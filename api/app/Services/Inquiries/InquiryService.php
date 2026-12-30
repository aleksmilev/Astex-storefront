<?php

namespace App\Services\Inquiries;

use App\Enums\BasketKind;
use App\Enums\InquiryKind;
use App\Enums\InquiryStatus;
use App\Mail\InquiryReceivedMail;
use App\Mail\NewInquiryMail;
use App\Models\Inquiry;
use App\Models\Pack;
use App\Services\Baskets\BasketOwner;
use App\Services\Baskets\BasketPricer;
use App\Services\Baskets\BasketReader;
use App\Services\Baskets\BasketService;
use App\Services\Baskets\PricedLine;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Creates inquiries from the public lead forms (segment 12, rules 3–6). Every method runs in one transaction:
 * the inquiry, its items and the initial history event. The quote form also empties the owner's quote list.
 *
 * @phpstan-type Fields array<string, mixed>
 */
class InquiryService
{
    /** The number shown to a bot whose honeypot was filled: well-formed, never stored. */
    public const FAKE_NUMBER = 'RQ-0000000';

    public function __construct(
        private readonly InquiryNumberGenerator $numbers,
        private readonly BasketReader $reader,
        private readonly BasketPricer $pricer,
        private readonly BasketService $baskets,
    ) {}

    /**
     * The quote lines that can be sent: visible products and visible packs. Unavailable lines are skipped.
     *
     * @return list<PricedLine>
     */
    public function quoteLines(BasketOwner $owner): array
    {
        $basket = $this->reader->baskets($owner)->get(BasketKind::Quote->value);

        return array_values(array_filter(
            $this->pricer->price($basket, BasketKind::Quote)->lines,
            fn (PricedLine $line) => $line->available,
        ));
    }

    public function quoteHasItems(BasketOwner $owner): bool
    {
        return $this->quoteLines($owner) !== [];
    }

    /** @param  Fields  $data */
    public function createQuote(BasketOwner $owner, array $data): Inquiry
    {
        $inquiry = DB::transaction(function () use ($owner, $data) {
            $lines = $this->quoteLines($owner);
            $inquiry = $this->create(InquiryKind::Quote, $data);

            foreach ($lines as $position => $line) {
                $inquiry->items()->create($this->snapshot($line, $position));
            }

            $this->baskets->clear($owner, BasketKind::Quote);

            return $inquiry;
        });

        return $this->notify($inquiry);
    }

    /** @param  Fields  $data */
    public function createWebsite(array $data): Inquiry
    {
        return $this->notify(DB::transaction(fn () => $this->create(InquiryKind::Website, $data)));
    }

    /** @param  Fields  $data */
    public function createQuestion(array $data): Inquiry
    {
        return $this->notify(DB::transaction(fn () => $this->create(InquiryKind::Question, $data)));
    }

    /** @param  Fields  $data */
    public function createContact(array $data): Inquiry
    {
        return $this->notify(DB::transaction(fn () => $this->create(InquiryKind::Contact, $data)));
    }

    /**
     * Queues the customer's auto-reply and the shop's notification (rule 8). A mail problem is reported but never
     * fails the request: the inquiry is already stored.
     */
    private function notify(Inquiry $inquiry): Inquiry
    {
        try {
            Mail::to($inquiry->email)->queue(new InquiryReceivedMail($inquiry));

            $shop = config('shop.notify_email');
            if (filled($shop)) {
                Mail::to($shop)->queue(new NewInquiryMail($inquiry));
            }
        } catch (Throwable $e) {
            report($e);
        }

        return $inquiry;
    }

    /** What a honeypot hit gets instead of an inquiry. Nothing is stored or mailed. */
    public function fakeNumber(InquiryKind $kind): string
    {
        Log::info('Inquiry honeypot filled: submission dropped.', ['kind' => $kind->value]);

        return self::FAKE_NUMBER;
    }

    /** @param  Fields  $data */
    private function create(InquiryKind $kind, array $data): Inquiry
    {
        $inquiry = Inquiry::create([
            'number' => $this->numbers->generate(),
            'kind' => $kind,
            'status' => InquiryStatus::New,
            'name' => $this->text($data['name'] ?? null) ?? '',
            'company' => $this->text($data['company'] ?? null),
            'email' => mb_strtolower($this->text($data['email'] ?? null) ?? ''),
            'phone' => $this->text($data['phone'] ?? null),
            'message' => $this->text($data['message'] ?? null),
            'site_type' => $data['site_type'] ?? null,
            'subject' => $data['subject'] ?? null,
            'product_id' => $data['product_id'] ?? null,
            'customer_id' => $this->customerId(),
        ]);

        $inquiry->events()->create([
            'type' => 'status',
            'from' => '',
            'to' => InquiryStatus::New->value,
            'by_name' => 'Система',
            'created_at' => $inquiry->created_at,
        ]);

        return $inquiry;
    }

    /** @return array<string, mixed> */
    private function snapshot(PricedLine $line, int $position): array
    {
        if ($line->pack !== null) {
            /** @var Pack $pack */
            $pack = $line->pack;

            return [
                'item_type' => 'pack',
                'pack_id' => $pack->id,
                'name' => $pack->name,
                'sku' => null,
                'config' => null,
                'options' => [],
                'qty' => $line->qty,
                'unit_base_cents' => null,
                'position' => $position,
            ];
        }

        return [
            'item_type' => 'product',
            'product_id' => $line->product->id,
            'name' => $line->product->name,
            'sku' => $line->product->sku,
            'config' => $line->config !== '' ? $line->config : null,
            'options' => array_map(fn (array $o) => [
                'label' => $o['group'],
                'choice' => $o['choice'],
                'extra_cents' => $o['extra_cents'],
            ], $line->options),
            'qty' => $line->qty,
            'unit_base_cents' => $line->pricing?->unitBase,
            'position' => $position,
        ];
    }

    /** The signed-in customer, if any. The `customer` guard arrives with segment 13. */
    private function customerId(): ?int
    {
        if (config('auth.guards.customer') === null) {
            return null;
        }

        $id = auth('customer')->id();

        return $id !== null ? (int) $id : null;
    }

    private function text(mixed $value): ?string
    {
        $value = is_string($value) ? trim($value) : null;

        return $value === '' ? null : $value;
    }
}
