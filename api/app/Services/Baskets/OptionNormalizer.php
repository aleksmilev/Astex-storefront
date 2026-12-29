<?php

namespace App\Services\Baskets;

use App\Models\Product;

/**
 * Turns requested choice ids into one choice per option group (rules 4, 5 and 12). Groups without a choice
 * get their first one. Needs `optionGroups.choices` loaded on the product.
 *
 * - strict (writes): ids that don't belong to the product, or two ids of one group, make the result invalid.
 * - lenient (reads): such ids are dropped, so a line survives an admin deleting a choice.
 */
class OptionNormalizer
{
    /** @param  array<int, mixed>  $requested */
    public function normalize(Product $product, array $requested, bool $strict): OptionSelection
    {
        $requested = array_values(array_unique(array_map('intval', $requested)));
        $valid = true;

        $groupOf = [];
        foreach ($product->optionGroups as $group) {
            foreach ($group->choices as $choice) {
                $groupOf[$choice->id] = $group->id;
            }
        }

        $picked = [];
        foreach ($requested as $id) {
            $groupId = $groupOf[$id] ?? null;
            if ($groupId === null || isset($picked[$groupId])) {
                $valid = false;

                continue;
            }
            $picked[$groupId] = $id;
        }

        if ($strict && ! $valid) {
            return new OptionSelection([], [], '', '', 0, false);
        }

        $ids = [];
        $options = [];
        $extra = 0;

        foreach ($product->optionGroups as $group) {
            $choice = isset($picked[$group->id])
                ? $group->choices->firstWhere('id', $picked[$group->id])
                : $group->choices->first();

            if ($choice === null) {
                continue; // a group with no choices cannot be priced or shown
            }

            $ids[] = $choice->id;
            $extra += $choice->extra_cents;
            $options[] = ['group' => $group->label, 'choice' => $choice->label, 'extra_cents' => (int) $choice->extra_cents];
        }

        sort($ids);

        // Rule 5: the text is shown only when something costs extra.
        $config = $extra > 0 ? implode(' / ', array_column($options, 'choice')) : '';

        return new OptionSelection($ids, $options, $config, implode('-', $ids), $extra);
    }
}
