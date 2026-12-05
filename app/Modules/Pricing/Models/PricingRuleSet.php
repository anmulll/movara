<?php

namespace App\Modules\Pricing\Models;

use Illuminate\Database\Eloquent\Model;

class PricingRuleSet extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'config_json' => 'array',
            'effective_from' => 'datetime',
            'effective_until' => 'datetime',
            'approved_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }
}
