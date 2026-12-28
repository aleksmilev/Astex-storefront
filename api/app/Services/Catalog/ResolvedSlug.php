<?php

namespace App\Services\Catalog;

use Illuminate\Database\Eloquent\Model;

/** A slug lookup hit. `redirected` is true when the slug was an old one (answer with a 301). */
final readonly class ResolvedSlug
{
    public function __construct(public Model $model, public bool $redirected) {}
}
