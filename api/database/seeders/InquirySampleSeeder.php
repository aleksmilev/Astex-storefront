<?php

namespace Database\Seeders;

use App\Enums\ContactSubject;
use App\Enums\InquiryStatus;
use App\Enums\SiteType;
use App\Models\Inquiry;
use App\Models\InquiryItem;
use App\Models\Pack;
use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Local-only sample inquiries, like the demo's `?dev=1` seed: 2 quotes (one with a pack), 1 website request,
 * 2 product questions and 1 contact message, in mixed statuses. Skipped when inquiries already exist.
 */
class InquirySampleSeeder extends Seeder
{
    public function run(): void
    {
        if (Inquiry::query()->exists()) {
            return;
        }

        $laptop = Product::query()->where('sku', 'AX-1001')->first();
        $monitor = Product::query()->where('sku', 'AX-1003')->first();
        $onRequest = Product::query()->where('sku', 'AX-1008')->first();
        $pack = Pack::query()->orderBy('position')->first();

        $quote = Inquiry::factory()->quote()->withInitialEvent()->create([
            'name' => 'Мария Георгиева', 'company' => 'Нова Логистика ООД', 'email' => 'maria@example.bg',
            'created_at' => now()->subHours(3),
        ]);
        foreach (array_filter([[$laptop, 5], [$monitor, 2]], fn (array $row) => $row[0] !== null) as $position => [$product, $qty]) {
            InquiryItem::factory()->create([
                'inquiry_id' => $quote->id, 'product_id' => $product->id, 'name' => $product->name, 'sku' => $product->sku,
                'qty' => $qty, 'unit_base_cents' => $product->price()->selling, 'position' => $position,
            ]);
        }

        $packQuote = Inquiry::factory()->quote()->withInitialEvent()->status(InquiryStatus::Processing)->create([
            'name' => 'Георги Петров', 'company' => 'Петров и сие', 'email' => 'georgi@example.bg',
            'message' => 'Търсим цялостно оборудване за нов офис.', 'created_at' => now()->subDays(1),
        ]);
        if ($onRequest !== null) {
            InquiryItem::factory()->create([
                'inquiry_id' => $packQuote->id, 'product_id' => $onRequest->id, 'name' => $onRequest->name,
                'sku' => $onRequest->sku, 'qty' => 1, 'unit_base_cents' => $onRequest->price()->selling, 'position' => 0,
            ]);
        }
        if ($pack !== null) {
            InquiryItem::factory()->pack($pack->name)->create([
                'inquiry_id' => $packQuote->id, 'pack_id' => $pack->id, 'qty' => 1, 'position' => 1,
            ]);
        }
        $packQuote->events()->create([
            'type' => 'status', 'from' => 'new', 'to' => 'processing', 'by_name' => 'Система', 'created_at' => now()->subHours(20),
        ]);

        Inquiry::factory()->website(SiteType::Shop)->withInitialEvent()->create([
            'name' => 'Иван Димитров', 'company' => 'Димитров Трейд', 'email' => 'ivan@example.bg',
            'created_at' => now()->subDays(2),
        ]);

        Inquiry::factory()->question($laptop)->withInitialEvent()->create([
            'name' => 'Елена Стоянова', 'email' => 'elena@example.bg', 'created_at' => now()->subDays(3),
        ]);
        Inquiry::factory()->question($onRequest)->withInitialEvent()->status(InquiryStatus::Closed)->create([
            'name' => 'Петър Колев', 'company' => 'Колев ЕООД', 'email' => 'petar@example.bg',
            'message' => 'Кога може да се достави?', 'created_at' => now()->subDays(6),
        ]);

        Inquiry::factory()->contact(ContactSubject::Delivery)->withInitialEvent()->status(InquiryStatus::Answered)->create([
            'name' => 'Анна Йорданова', 'email' => 'anna@example.bg', 'created_at' => now()->subDays(4),
        ]);
    }
}
