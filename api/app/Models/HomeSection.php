<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** One of the 7 home page sections (config content.home_sections): its order and visibility. */
#[Fillable(['key', 'position', 'is_visible'])]
class HomeSection extends Model
{
    protected function casts(): array
    {
        return ['is_visible' => 'boolean', 'position' => 'integer'];
    }
}
