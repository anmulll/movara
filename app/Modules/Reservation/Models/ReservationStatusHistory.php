<?php

namespace App\Modules\Reservation\Models;

use Illuminate\Database\Eloquent\Model;

class ReservationStatusHistory extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['changed_at' => 'datetime'];
    }
}
