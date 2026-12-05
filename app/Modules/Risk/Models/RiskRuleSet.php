<?php

namespace App\Modules\Risk\Models;

use Illuminate\Database\Eloquent\Model;

class RiskRuleSet extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'factors_json' => 'array', 'thresholds_json' => 'array',
            'effective_from' => 'datetime', 'effective_until' => 'datetime',
            'approved_at' => 'datetime', 'is_active' => 'boolean',
        ];
    }
}
