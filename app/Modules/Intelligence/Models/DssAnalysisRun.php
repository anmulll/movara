<?php

namespace App\Modules\Intelligence\Models;

use Illuminate\Database\Eloquent\Model;

class DssAnalysisRun extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'period_start' => 'date',
            'period_end' => 'date',
            'filters_json' => 'array',
            'result_json' => 'array',
            'generated_at' => 'datetime',
        ];
    }
}
