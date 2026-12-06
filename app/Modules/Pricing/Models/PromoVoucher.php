<?php

namespace App\Modules\Pricing\Models;

use Illuminate\Database\Eloquent\Model;

class PromoVoucher extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'discount_value' => 'decimal:2',
            'max_discount' => 'decimal:2',
            'min_days' => 'integer',
            'quota' => 'integer',
            'used_count' => 'integer',
            'valid_from' => 'datetime',
            'valid_until' => 'datetime',
            'is_active' => 'boolean',
        ];
    }
}
