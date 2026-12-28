<?php

namespace Tests\Support\Lockable;

use App\Models\Concerns\HasMicrosecondTimestamps;
use Illuminate\Database\Eloquent\Model;

class Thing extends Model
{
    use HasMicrosecondTimestamps;

    protected $table = 'lockable_things';

    protected $guarded = [];
}
