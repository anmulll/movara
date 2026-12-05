<?php

namespace App\Modules\Reservation\Models;

use App\Modules\Reservation\Enums\ReservationStatus;
use App\Shared\Support\Concerns\ScopedByBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Reservation extends Model
{
    use ScopedByBranch;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'start_at' => 'datetime',
            'end_at' => 'datetime',
            'hold_expires_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'status' => ReservationStatus::class,
            'quoted_total' => 'decimal:2',
        ];
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(ReservationStatusHistory::class);
    }

    public function changes(): HasMany
    {
        return $this->hasMany(ReservationChange::class);
    }
}
