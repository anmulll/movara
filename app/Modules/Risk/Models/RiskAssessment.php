<?php

namespace App\Modules\Risk\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RiskAssessment extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['assessed_at' => 'datetime'];
    }

    public function factors(): HasMany
    {
        return $this->hasMany(RiskAssessmentFactor::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(RiskReview::class);
    }

    /** HIGH (manual review) dan CRITICAL (transaction hold) menahan transaksi sampai direview. */
    public function blocksTransaction(): bool
    {
        return $this->status === 'pending_review';
    }
}
