<?php

namespace App\Events;

use App\Models\Category;
use Illuminate\Foundation\Events\Dispatchable;

class CategoryRestored
{
    use Dispatchable;

    public function __construct(public Category $category) {}
}
