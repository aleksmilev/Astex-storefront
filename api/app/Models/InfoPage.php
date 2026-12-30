<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * One of the 12 info pages. `key` is the demo id (about, how, contact, …); the storefront attaches special blocks by it.
 * `sections` is a list of `{heading, html}` with sanitized HTML that may contain `{{phone}}`-style placeholders.
 */
#[Fillable(['key', 'slug', 'title', 'lead', 'photo_path', 'sections', 'nav_group', 'position', 'needs_legal_review', 'seed_hash'])]
class InfoPage extends Model
{
    protected function casts(): array
    {
        return [
            'sections' => 'array',
            'needs_legal_review' => 'boolean',
            'position' => 'integer',
        ];
    }
}
