<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/**
 * One immutable admin action. Rows are only ever inserted.
 */
class AuditLog extends Model
{
    public const UPDATED_AT = null;

    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'changes' => 'array',
            'created_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<Admin, $this> */
    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class);
    }

    public function save(array $options = []): bool
    {
        if ($this->exists) {
            throw new LogicException('Записите в журнала не могат да се променят.');
        }

        return parent::save($options);
    }

    public function delete(): never
    {
        throw new LogicException('Записите в журнала не могат да се изтриват.');
    }
}
