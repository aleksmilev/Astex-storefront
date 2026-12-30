<?php

namespace App\Services\Orders;

use App\Enums\OrderEventType;
use App\Enums\OrderStatus;
use App\Events\OrderStatusChanged;
use App\Filament\Support\OptimisticLockGuard;
use App\Filament\Support\StaleRecordException;
use App\Models\Admin;
use App\Models\Order;
use App\Services\Audit\AuditLogger;
use App\Support\SofiaDate;
use Illuminate\Support\Facades\DB;

/**
 * The admin's «Обработка на поръчката» (segment 14, rules 37–38): status, shipment reference, proforma number,
 * payment and the internal note. One history event per changed aspect, one audit entry, nothing at all when
 * nothing changed. Any status may be set; the customer is mailed only when asked and the new status notifies.
 */
class OrderProcessor
{
    public function __construct(private readonly AuditLogger $audit) {}

    /**
     * @param  array{status?: OrderStatus|string|null, shipment_ref?: ?string, proforma_number?: ?string, is_paid?: mixed, paid_on?: ?string, admin_note?: ?string, notify_customer?: mixed}  $data
     * @param  ?string  $expectedToken  The `updated_at` token the form was loaded with (OptimisticLockGuard).
     *
     * @throws StaleRecordException when someone else saved the order after the form was loaded
     */
    public function update(Order $order, array $data, Admin $admin, ?string $expectedToken): Order
    {
        $notify = false;

        $saved = DB::transaction(function () use ($order, $data, $admin, $expectedToken, &$notify) {
            /** @var Order $locked */
            $locked = Order::query()->lockForUpdate()->findOrFail($order->getKey());
            OptimisticLockGuard::assertFresh($locked, $expectedToken);

            $status = $data['status'] ?? $locked->status;
            $status = $status instanceof OrderStatus ? $status : OrderStatus::from((string) $status);
            $shipment = $this->text($data['shipment_ref'] ?? null);
            $proforma = $this->text($data['proforma_number'] ?? null);
            $note = $this->text($data['admin_note'] ?? null);
            $isPaid = (bool) ($data['is_paid'] ?? false);
            $paidOn = $isPaid
                ? ($this->text($data['paid_on'] ?? null) ?? $locked->paid_on?->toDateString() ?? SofiaDate::today())
                : null;

            $statusChanged = $status !== $locked->status;
            $shipmentChanged = $shipment !== $this->text($locked->shipment_ref);
            $proformaChanged = $proforma !== $this->text($locked->proforma_number);
            $noteChanged = $note !== $this->text($locked->admin_note);
            $paidChanged = $isPaid !== $locked->is_paid;
            $paidOnChanged = $paidOn !== $locked->paid_on?->toDateString();

            if (! ($statusChanged || $shipmentChanged || $proformaChanged || $noteChanged || $paidChanged || $paidOnChanged)) {
                return $locked;
            }

            $changes = [];
            $events = [];
            if ($statusChanged) {
                $changes['status'] = ['from' => $locked->status->value, 'to' => $status->value];
                $events[] = [OrderEventType::Status, $locked->status->value, $status->value];
            }
            if ($noteChanged) {
                $changes['admin_note'] = ['from' => $locked->admin_note, 'to' => $note];
                $events[] = [OrderEventType::Note, null, 'Бележката е променена'];
            }
            if ($shipmentChanged) {
                $changes['shipment_ref'] = ['from' => $locked->shipment_ref, 'to' => $shipment];
                $events[] = [OrderEventType::Shipment, null, $shipment ?? '—'];
            }
            if ($proformaChanged) {
                $changes['proforma_number'] = ['from' => $locked->proforma_number, 'to' => $proforma];
            }
            if ($paidChanged) {
                $changes['is_paid'] = ['from' => $locked->is_paid, 'to' => $isPaid];
                $events[] = [OrderEventType::Payment, null, $isPaid ? 'Платена' : 'Неплатена'];
            }
            if ($paidOnChanged) {
                $changes['paid_on'] = ['from' => $locked->paid_on?->toDateString(), 'to' => $paidOn];
            }

            $summary = $statusChanged
                ? "Поръчка #{$locked->number}: {$locked->status->label()} → {$status->label()}"
                : "Обновена поръчка #{$locked->number}";

            foreach ($events as [$type, $from, $to]) {
                $locked->events()->create([
                    'type' => $type, 'from' => $from, 'to' => $to,
                    'admin_id' => $admin->getKey(), 'by_name' => $admin->name, 'created_at' => now(),
                ]);
            }

            $locked->forceFill([
                'status' => $status,
                'shipment_ref' => $shipment,
                'proforma_number' => $proforma,
                'is_paid' => $isPaid,
                'paid_on' => $paidOn,
                'admin_note' => $note,
            ])->save();

            $this->audit->log($statusChanged ? 'status' : 'update', 'order', (string) $locked->getKey(), $summary, $changes, $admin);

            $notify = $statusChanged && $status->notifiesCustomer() && filter_var($data['notify_customer'] ?? false, FILTER_VALIDATE_BOOL);

            return $locked;
        });

        if ($notify) {
            OrderStatusChanged::dispatch($saved);
        }

        return $saved;
    }

    private function text(mixed $value): ?string
    {
        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }
}
