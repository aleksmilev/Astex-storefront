<?php

namespace App\Services\Baskets;

/** The result of normalizing a product's option choices. */
final readonly class OptionSelection
{
    /**
     * @param  list<int>  $choiceIds  sorted ascending
     * @param  list<array{group: string, choice: string, extra_cents: int}>  $options  in group order
     */
    public function __construct(
        public array $choiceIds,
        public array $options,
        public string $config,
        public string $configKey,
        public int $extraCents,
        public bool $valid = true,
    ) {}
}
