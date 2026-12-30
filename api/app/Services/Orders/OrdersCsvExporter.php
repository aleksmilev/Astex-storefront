<?php

namespace App\Services\Orders;

use App\Models\Order;
use App\Support\SofiaDate;

/**
 * The orders CSV (segment 14, rule 40): UTF-8 BOM, `;` separator, every cell quoted, CRLF (opens correctly in Excel).
 */
class OrdersCsvExporter
{
    public const HEADER = ['Номер', 'Дата', 'Клиент', 'Фирма', 'Имейл', 'Телефон', 'Артикули', 'Общо с ДДС', 'Статус'];

    /**
     * @param  resource  $handle
     * @param  iterable<Order>  $orders  Orders loaded with `items_qty_sum` (else the quantity is queried per order).
     */
    public function write($handle, iterable $orders): void
    {
        fwrite($handle, "\xEF\xBB\xBF");
        $this->row($handle, self::HEADER);

        foreach ($orders as $order) {
            $this->row($handle, [
                $order->number,
                SofiaDate::format($order->created_at),
                $order->customer_name,
                (string) $order->company,
                $order->email,
                (string) $order->phone,
                (string) $order->itemsQty(),
                self::amount($order->total_cents),
                $order->status->label(),
            ]);
        }
    }

    public function fileName(): string
    {
        return 'porachki-'.SofiaDate::today().'.csv';
    }

    /** `125880` → `1258,80`. */
    public static function amount(int $cents): string
    {
        return ($cents < 0 ? '-' : '').intdiv(abs($cents), 100).','.str_pad((string) (abs($cents) % 100), 2, '0', STR_PAD_LEFT);
    }

    /**
     * @param  resource  $handle
     * @param  list<string>  $cells
     */
    private function row($handle, array $cells): void
    {
        $cells = array_map(function (string $cell): string {
            // A cell starting with = + - @ would run as a formula in a spreadsheet.
            $cell = preg_match('/^[=+\-@\t\r]/', $cell) === 1 && ! preg_match('/^\+?[\d\s]+$/', $cell) ? "'".$cell : $cell;

            return '"'.str_replace('"', '""', $cell).'"';
        }, $cells);

        fwrite($handle, implode(';', $cells)."\r\n");
    }
}
