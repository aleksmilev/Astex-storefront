<?php

namespace Database\Seeders;

use App\Enums\OrderEventType;
use App\Enums\OrderStatus;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use Database\Factories\OrderFactory;
use Illuminate\Database\Seeder;

/**
 * Local-only sample orders, like the demo's `?dev=1` seed: 12 orders spaced 1.3 days apart in mixed statuses
 * (4 «Нова»), every 5th one a pickup, every 3rd linked to the demo customer. Totals come from the same
 * PriceCalculator the checkout uses. Skipped when orders already exist and outside the `local` environment.
 */
class DevOrdersSeeder extends Seeder
{
    /** @var list<OrderStatus> */
    private const STATUSES = [
        OrderStatus::Placed, OrderStatus::Placed, OrderStatus::Placed, OrderStatus::Confirmed,
        OrderStatus::Processing, OrderStatus::Processing, OrderStatus::Shipped, OrderStatus::Shipped,
        OrderStatus::Delivered, OrderStatus::Delivered, OrderStatus::Cancelled, OrderStatus::Placed,
    ];

    /** @var list<array{string, string, string}> name, company, phone */
    private const PEOPLE = [
        ['Иван Петров', 'Петров ЕООД', '0888 123 456'],
        ['Мария Георгиева', '', '0899 222 333'],
        ['Георги Димитров', 'Дигитал ООД', '0877 555 010'],
        ['Елена Стоянова', 'Стоянова и Ко', '0888 765 432'],
    ];

    private const CITIES = ['София', 'Пловдив', 'Варна', 'Бургас'];

    public function run(): void
    {
        if (! app()->environment('local') || Order::query()->exists()) {
            return;
        }

        $demoCustomer = Customer::query()->where('email', CustomerSeeder::DEV_EMAIL)->first();

        foreach (self::STATUSES as $i => $status) {
            [$name, $company, $phone] = self::PEOPLE[$i % 4];
            $createdAt = now()->subMinutes((int) round($i * 1.3 * 24 * 60));

            $factory = Order::factory()
                ->withItems($this->lines($i))
                ->status($status)
                ->state([
                    'customer_name' => $name,
                    'company' => $company !== '' ? $company : null,
                    'eik' => $company !== '' ? '2000000'.str_pad((string) $i, 2, '0', STR_PAD_LEFT) : null,
                    'email' => 'client'.$i.'@example.bg',
                    'phone' => $phone,
                    'city' => self::CITIES[$i % 4],
                    'address' => 'ул. Примерна '.($i + 1),
                    'vat_shown' => $i % 2 === 0,
                    'created_at' => $createdAt,
                ]);

            if ($i % 5 === 4) {
                $factory = $factory->pickup();
            }
            if ($i % 3 === 0 && $demoCustomer !== null) {
                $factory = $factory->forCustomer($demoCustomer);
            }

            $order = $factory->create();
            OrderFactory::recalculate($order);

            $order->events()->create([
                'type' => OrderEventType::Status, 'from' => null, 'to' => OrderStatus::Placed->value,
                'by_name' => 'Система', 'created_at' => $createdAt,
            ]);
            if ($status !== OrderStatus::Placed) {
                $order->events()->create([
                    'type' => OrderEventType::Status, 'from' => OrderStatus::Placed->value, 'to' => $status->value,
                    'by_name' => 'Test Admin', 'created_at' => $createdAt,
                ]);
            }
        }

        $this->command?->info('Dev orders: 12 sample orders (4 «Нова»).');
    }

    /**
     * One line of AX-1001/1004/1009/1002 (qty 1 + i % 6) and one of AX-1005/1006/1010, from the seeded catalog.
     *
     * @return list<array<string, mixed>>
     */
    private function lines(int $i): array
    {
        $first = ['AX-1001', 'AX-1004', 'AX-1009', 'AX-1002'][$i % 4];
        $second = ['AX-1005', 'AX-1006', 'AX-1010'][$i % 3];

        $lines = [];
        foreach ([[$first, 1 + $i % 6], [$second, 1]] as [$sku, $qty]) {
            $product = Product::query()->where('sku', $sku)->first();
            if ($product === null) {
                continue;
            }
            $lines[] = [
                'product_id' => $product->id, 'sku' => $product->sku, 'name' => $product->name,
                'qty' => $qty, 'unit_base_cents' => $product->price()->selling,
            ];
        }

        return $lines;
    }
}
