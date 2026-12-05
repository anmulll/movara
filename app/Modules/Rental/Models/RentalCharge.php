<?php

namespace App\Modules\Rental\Models;

use App\Models\User;
use App\Modules\Rental\Enums\ChargeType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RentalCharge extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'type' => ChargeType::class,
            'amount' => 'decimal:2',
        ];
    }

    public function rentalTransaction(): BelongsTo
    {
        return $this->belongsTo(RentalTransaction::class);
    }

    public function damageReport(): BelongsTo
    {
        return $this->belongsTo(RentalDamageReport::class, 'rental_damage_report_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
