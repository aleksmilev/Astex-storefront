<?php

namespace Tests\Feature\Inquiries;

use App\Enums\ContactSubject;
use App\Enums\InquiryKind;
use App\Enums\InquiryStatus;
use App\Enums\SiteType;
use App\Models\Admin;
use App\Models\Inquiry;
use App\Models\InquiryEvent;
use App\Models\InquiryItem;
use App\Models\Pack;
use App\Models\Product;
use App\Services\Inquiries\InquiryNumberGenerator;
use Database\Seeders\CatalogSeeder;
use Database\Seeders\InquirySampleSeeder;
use Database\Seeders\PackSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

class InquiryModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_tables_have_the_planned_columns(): void
    {
        $this->assertTrue(Schema::hasColumns('inquiries', [
            'number', 'kind', 'status', 'name', 'company', 'email', 'phone', 'message', 'site_type', 'subject',
            'product_id', 'customer_id', 'admin_note', 'created_at', 'updated_at',
        ]));
        $this->assertTrue(Schema::hasColumns('inquiry_items', [
            'inquiry_id', 'item_type', 'product_id', 'pack_id', 'name', 'sku', 'config', 'options', 'qty',
            'unit_base_cents', 'position',
        ]));
        $this->assertTrue(Schema::hasColumns('inquiry_events', [
            'inquiry_id', 'type', 'from', 'to', 'admin_id', 'by_name', 'created_at',
        ]));
    }

    public function test_factory_persists_each_kind_with_its_fields_and_casts(): void
    {
        $quote = Inquiry::factory()->quote()->create();
        $website = Inquiry::factory()->website(SiteType::Shop)->create();
        $question = Inquiry::factory()->question()->create();
        $contact = Inquiry::factory()->contact(ContactSubject::Service)->create();

        $this->assertSame(InquiryKind::Quote, $quote->fresh()->kind);
        $this->assertSame(InquiryStatus::New, $quote->fresh()->status);
        $this->assertSame(SiteType::Shop, $website->fresh()->site_type);
        $this->assertNotNull($question->fresh()->product_id);
        $this->assertSame(ContactSubject::Service, $contact->fresh()->subject);
        $this->assertMatchesRegularExpression('/^RQ-\d{7}$/', $quote->number);
    }

    public function test_relations_items_ordered_by_position_and_events_newest_first(): void
    {
        $inquiry = Inquiry::factory()->quote()->create();
        InquiryItem::factory()->create(['inquiry_id' => $inquiry->id, 'name' => 'Втори', 'position' => 1, 'options' => [['label' => 'RAM', 'choice' => '32 GB', 'extra_cents' => 9000]]]);
        InquiryItem::factory()->pack('Старт')->create(['inquiry_id' => $inquiry->id, 'name' => 'Първи', 'position' => 0]);
        InquiryEvent::factory()->create(['inquiry_id' => $inquiry->id, 'created_at' => now()->subHour(), 'to' => 'new']);
        $admin = Admin::factory()->create();
        InquiryEvent::factory()->note()->create(['inquiry_id' => $inquiry->id, 'admin_id' => $admin->id, 'by_name' => $admin->name, 'created_at' => now()]);

        $inquiry = $inquiry->fresh();

        $this->assertSame(['Първи', 'Втори'], $inquiry->items->pluck('name')->all());
        $this->assertNull($inquiry->items[0]->unit_base_cents);
        $this->assertSame('32 GB', $inquiry->items[1]->options[0]['choice']);
        $this->assertSame(['note', 'status'], $inquiry->events->pluck('type')->all());
        $this->assertSame($admin->id, $inquiry->events[0]->admin->id);
    }

    public function test_deleting_a_product_keeps_the_inquiry_and_its_snapshot(): void
    {
        $product = Product::factory()->create();
        $inquiry = Inquiry::factory()->question($product)->create();
        $item = InquiryItem::factory()->create(['inquiry_id' => $inquiry->id, 'product_id' => $product->id, 'name' => 'Снимка']);

        $product->delete();

        $this->assertNull($inquiry->fresh()->product_id);
        $this->assertNull($item->fresh()->product_id);
        $this->assertSame('Снимка', $item->fresh()->name);
    }

    public function test_deleting_an_inquiry_removes_its_items_and_events(): void
    {
        $inquiry = Inquiry::factory()->quote()->withInitialEvent()->create();
        InquiryItem::factory()->create(['inquiry_id' => $inquiry->id]);

        $inquiry->delete();

        $this->assertSame(0, InquiryItem::count());
        $this->assertSame(0, InquiryEvent::count());
    }

    public function test_updated_at_keeps_microseconds_so_it_can_be_a_lock_token(): void
    {
        $inquiry = Inquiry::factory()->quote()->create();
        $first = $inquiry->fresh()->updated_at->format('Y-m-d H:i:s.u');

        $inquiry->update(['admin_note' => 'Бележка']);

        $this->assertNotSame($first, $inquiry->fresh()->updated_at->format('Y-m-d H:i:s.u'));
    }

    public function test_number_generator_uses_the_prefix_and_seven_digits(): void
    {
        $number = app(InquiryNumberGenerator::class)->generate();

        $this->assertMatchesRegularExpression('/^RQ-[1-9]\d{6}$/', $number);
    }

    public function test_number_generator_retries_after_a_collision(): void
    {
        Inquiry::factory()->create(['number' => 'RQ-1234567']);
        $draws = [1234567, 1234567, 7654321];
        $generator = new InquiryNumberGenerator(function () use (&$draws): int {
            return array_shift($draws);
        });

        $this->assertSame('RQ-7654321', $generator->generate());
        $this->assertSame([], $draws);
    }

    public function test_number_generator_gives_up_after_five_collisions(): void
    {
        Inquiry::factory()->create(['number' => 'RQ-1234567']);
        $calls = 0;
        $generator = new InquiryNumberGenerator(function () use (&$calls): int {
            $calls++;

            return 1234567;
        });

        try {
            $generator->generate();
            $this->fail('Expected an exception.');
        } catch (RuntimeException) {
            $this->assertSame(5, $calls);
        }
    }

    public function test_number_is_unique_in_the_database(): void
    {
        Inquiry::factory()->create(['number' => 'RQ-1234567']);

        $this->expectException(UniqueConstraintViolationException::class);
        Inquiry::factory()->create(['number' => 'RQ-1234567']);
    }

    public function test_sample_seeder_creates_the_demo_like_set_once(): void
    {
        $this->seed(CatalogSeeder::class);
        $this->seed(PackSeeder::class);

        $this->seed(InquirySampleSeeder::class);
        $this->seed(InquirySampleSeeder::class);

        $this->assertSame(6, Inquiry::count());
        $this->assertSame(
            ['contact' => 1, 'question' => 2, 'quote' => 2, 'website' => 1],
            Inquiry::query()->get()->countBy(fn ($i) => $i->kind->value)->sortKeys()->all(),
        );
        $this->assertTrue(Inquiry::query()->get()->every(fn ($i) => $i->events()->count() >= 1));
        $this->assertSame(1, InquiryItem::query()->where('item_type', 'pack')->count());
        $this->assertGreaterThan(1, Pack::count());
        $this->assertGreaterThan(1, Inquiry::query()->distinct('status')->count('status'));
    }
}
