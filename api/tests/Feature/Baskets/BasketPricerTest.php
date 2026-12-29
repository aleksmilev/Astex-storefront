<?php

namespace Tests\Feature\Baskets;

use App\Enums\BasketKind;
use App\Models\BasketItem;
use App\Models\Category;
use App\Models\Pack;
use App\Models\ProductOptionChoice;
use App\Services\Baskets\BasketPricer;

/**
 * Expected numbers are CMS.buildOrder's: unitCents = round(price × tierFactor(qty)), line = unit × qty.
 * AX-1001 selling 689,00 €; with 32 GB (+70,00 €) the unit base is 75 900 cents.
 */
class BasketPricerTest extends BasketTestCase
{
    private function price(BasketKind $kind = BasketKind::Cart)
    {
        return app(BasketPricer::class)->price($this->basket($kind)->fresh(), $kind);
    }

    public function test_ax_1001_with_32gb_crosses_the_tiers(): void
    {
        $ids = $this->choices('AX-1001', ['32 GB', '512 GB SSD']);
        $cart = $this->basket(BasketKind::Cart);
        $item = $this->line($cart, 'AX-1001', 1, $ids);

        foreach ([[1, 75900, 75900], [4, 75900, 303600], [5, 73623, 368115], [9, 73623, 662607], [10, 72105, 721050]] as [$qty, $unit, $line]) {
            $item->update(['qty' => $qty]);
            $l = $this->price()->lines[0];

            $this->assertSame(75900, $l->pricing->unitBase, "base at qty $qty");
            $this->assertSame($unit, $l->pricing->unit, "unit at qty $qty");
            $this->assertSame($line, $l->pricing->line, "line at qty $qty");
        }
    }

    public function test_promotion_comes_before_the_tier(): void
    {
        $this->line($this->basket(BasketKind::Cart), 'AX-1009', 5);

        $l = $this->price()->lines[0];

        $this->assertSame(11815, $l->pricing->unitBase);
        $this->assertSame(11461, $l->pricing->unit);
        $this->assertSame(57305, $l->pricing->line);
    }

    public function test_config_text_is_empty_when_all_extras_are_zero(): void
    {
        $this->line($this->basket(BasketKind::Cart), 'AX-1001', 1, $this->choices('AX-1001', ['16 GB', '512 GB SSD']));

        $l = $this->price()->lines[0];

        $this->assertSame('', $l->config);
        $this->assertCount(2, $l->options);
        $this->assertSame(68900, $l->pricing->unitBase);
    }

    public function test_config_text_lists_all_chosen_labels_in_group_order(): void
    {
        $this->line($this->basket(BasketKind::Cart), 'AX-1001', 1, $this->choices('AX-1001', ['32 GB', '512 GB SSD']));

        $this->assertSame('32 GB / 512 GB SSD', $this->price()->lines[0]->config);
    }

    public function test_a_line_without_stored_choices_gets_the_defaults_and_is_not_flagged_changed_only_when_complete(): void
    {
        $this->line($this->basket(BasketKind::Cart), 'AX-1001', 1, []);

        $l = $this->price()->lines[0];

        // Stored [] vs normalized [first, first]: this is drift (a group was added), so it is flagged.
        $this->assertTrue($l->optionsChanged);
        $this->assertCount(2, $l->choiceIds);
    }

    public function test_a_deleted_choice_falls_back_to_the_default_and_flags_options_changed(): void
    {
        $ids = $this->choices('AX-1001', ['32 GB', '1 TB SSD']);
        $this->line($this->basket(BasketKind::Cart), 'AX-1001', 1, $ids);

        $thirtyTwo = ProductOptionChoice::query()->where('label', '32 GB')->firstOrFail();
        $thirtyTwo->delete();

        $l = $this->price()->lines[0];

        $this->assertTrue($l->optionsChanged);
        $this->assertSame('16 GB', $l->options[0]['choice']);
        $this->assertSame('1 TB SSD', $l->options[1]['choice']);
        $this->assertSame(68900 + 6000, $l->pricing->unitBase);
        // Nothing is written on read.
        $this->assertSame($ids, BasketItem::first()->choice_ids);
    }

    public function test_an_archived_product_line_is_unavailable_and_excluded(): void
    {
        $cart = $this->basket(BasketKind::Cart);
        $this->line($cart, 'AX-1009', 2);
        $this->line($cart, 'AX-1001', 1);
        $this->product('AX-1009')->update(['is_archived' => true]);

        $priced = $this->price();
        $archived = $priced->lines[0];

        $this->assertFalse($archived->available);
        $this->assertSame('Продуктът не е наличен.', $archived->unavailableReason);
        $this->assertNull($archived->pricing);
        $this->assertSame(1, $priced->count);
        $this->assertSame(68900, $priced->subtotal);
    }

    public function test_a_product_in_an_archived_category_is_unavailable(): void
    {
        $this->line($this->basket(BasketKind::Cart), 'AX-1009', 1);
        Category::query()->whereKey($this->product('AX-1009')->category_id)->update(['is_archived' => true]);

        $l = $this->price()->lines[0];

        $this->assertFalse($l->available);
        $this->assertFalse($l->productVisible);
    }

    public function test_a_cart_line_that_went_on_request_is_unavailable_but_still_priced(): void
    {
        $cart = $this->basket(BasketKind::Cart);
        $this->line($cart, 'AX-1009', 3);
        $this->product('AX-1009')->update(['in_stock' => false]);

        $priced = $this->price();
        $l = $priced->lines[0];

        $this->assertFalse($l->available);
        $this->assertSame('Продуктът е по заявка. Свържете се с нас за повече информация.', $l->unavailableReason);
        $this->assertNotNull($l->pricing);
        $this->assertSame(0, $priced->count);
        $this->assertSame(0, $priced->subtotal);
    }

    public function test_an_on_request_product_is_available_in_the_quote_list(): void
    {
        $this->line($this->basket(BasketKind::Quote), 'AX-1008', 2);

        $priced = $this->price(BasketKind::Quote);

        $this->assertTrue($priced->lines[0]->available);
        $this->assertSame(2, $priced->count);
        $this->assertSame(27900 * 2, $priced->subtotal);
    }

    public function test_quote_packs_count_as_lines_but_not_in_totals(): void
    {
        $quote = $this->basket(BasketKind::Quote);
        $pack = Pack::query()->visible()->firstOrFail();
        BasketItem::create(['basket_id' => $quote->id, 'item_type' => 'pack', 'pack_id' => $pack->id, 'config_key' => '', 'qty' => 2]);
        $this->line($quote, 'AX-1001', 1);

        $priced = $this->price(BasketKind::Quote);

        $this->assertSame(3, $priced->count);
        $this->assertNull($priced->lines[0]->pricing);
        $this->assertSame(68900, $priced->subtotal);
    }

    public function test_a_hidden_pack_line_is_unavailable(): void
    {
        $quote = $this->basket(BasketKind::Quote);
        $pack = Pack::query()->firstOrFail();
        BasketItem::create(['basket_id' => $quote->id, 'item_type' => 'pack', 'pack_id' => $pack->id, 'config_key' => '', 'qty' => 1]);
        $pack->update(['is_hidden' => true]);

        $l = $this->price(BasketKind::Quote)->lines[0];

        $this->assertFalse($l->available);
        $this->assertSame('Пакетът не е наличен.', $l->unavailableReason);
    }

    public function test_vat_total(): void
    {
        $cart = $this->basket(BasketKind::Cart);
        $this->line($cart, 'AX-1009', 5); // 57 305
        $this->line($cart, 'AX-1001', 1, $this->choices('AX-1001', ['16 GB', '512 GB SSD'])); // 68 900

        $priced = $this->price();

        $this->assertSame(126205, $priced->subtotal);
        $this->assertSame(25241, $priced->vat); // round(126 205 × 0.2) = 25 241
        $this->assertSame(151446, $priced->total);
        $this->assertSame(6, $priced->count);
    }

    public function test_an_unknown_owner_gets_an_empty_priced_basket(): void
    {
        $priced = app(BasketPricer::class)->price(null, BasketKind::Cart);

        $this->assertSame([], $priced->lines);
        $this->assertSame(0, $priced->count);
        $this->assertSame(0, $priced->total);
    }
}
