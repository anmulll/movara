<?php

namespace App\Modules\Reservation\Models;

use Illuminate\Database\Eloquent\Model;

class ReservationChange extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'old_start_at' => 'datetime', 'old_end_at' => 'datetime',
            'new_start_at' => 'datetime', 'new_end_at' => 'datetime',
        ];
    }
}
