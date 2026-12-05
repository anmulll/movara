<?php

namespace App\Modules\Pricing\Models;

use Illuminate\Database\Eloquent\Model;

class ReservationPriceComponent extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['metadata_json' => 'array'];
    }
}
