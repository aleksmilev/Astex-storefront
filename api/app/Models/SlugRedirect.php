<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** An old product/category slug that still resolves (301) to the entity after a rename. */
#[Fillable(['entity_type', 'old_slug', 'entity_id'])]
class SlugRedirect extends Model {}
