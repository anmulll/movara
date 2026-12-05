<?php

namespace App\Modules\Risk\Models;

use Illuminate\Database\Eloquent\Model;

class RiskReview extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['reviewed_at' => 'datetime'];
    }
}
