<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * An override of a registry default: a JSON string for texts, `{path, alt}` for image slots.
 */
class ContentEntry extends Model
{
    public const CREATED_AT = null;

    public $incrementing = false;

    protected $primaryKey = 'key';

    protected $keyType = 'string';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'value' => 'json',
            'updated_at' => 'datetime',
        ];
    }
}
