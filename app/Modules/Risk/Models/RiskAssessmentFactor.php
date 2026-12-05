<?php

namespace App\Modules\Risk\Models;

use Illuminate\Database\Eloquent\Model;

class RiskAssessmentFactor extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['raw_value_json' => 'array'];
    }
}
