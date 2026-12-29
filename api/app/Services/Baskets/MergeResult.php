<?php

namespace App\Services\Baskets;

/** Counts of guest lines that were reassigned, summed into an existing line, or dropped at the line cap. */
final readonly class MergeResult
{
    public function __construct(
        public int $moved = 0,
        public int $merged = 0,
        public int $dropped = 0,
    ) {}
}
