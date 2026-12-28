<?php

namespace App\Models;

use Database\Factories\AdminFactory;
use Filament\Models\Contracts\FilamentUser;
use Filament\Panel;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;

/**
 * Back-office staff. Separate identity from storefront customers (own table, own `admin` guard).
 * All admins have equal rights; there are no roles.
 */
#[Fillable(['name', 'email', 'password', 'is_active', 'last_login_at', 'password_changed_at'])]
#[Hidden(['password', 'remember_token'])]
class Admin extends Authenticatable implements FilamentUser
{
    /** @use HasFactory<AdminFactory> */
    use HasFactory;

    /** Inactive admins never get into the panel (their open sessions end in EnsureAdminSessionFresh). */
    public function canAccessPanel(Panel $panel): bool
    {
        return $this->is_active;
    }

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'last_login_at' => 'immutable_datetime',
            'password_changed_at' => 'immutable_datetime',
            'password' => 'hashed',
        ];
    }

    /** Emails are stored trimmed and lowercase. */
    protected function email(): Attribute
    {
        return Attribute::set(fn (string $value) => mb_strtolower(trim($value)));
    }

    /** @param  Builder<Admin>  $query */
    public function scopeActive(Builder $query): void
    {
        $query->where('is_active', true);
    }
}
