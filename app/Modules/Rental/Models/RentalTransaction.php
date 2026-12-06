<?php

namespace App\Modules\Rental\Models;

use App\Models\User;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Rental\Enums\InspectionType;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Concerns\ScopedByBranch;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Transaksi operasional rental (PR-004): dibuat saat pickup dari reservation Confirmed.
 * Status & open_vehicle_id hanya diubah lewat service Rental (pickup/return/complete).
 */
class RentalTransaction extends Model
{
    use ScopedByBranch;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'status' => RentalStatus::class,
            'scheduled_start_at' => 'datetime',
            'scheduled_end_at' => 'datetime',
            'picked_up_at' => 'datetime',
            'returned_at' => 'datetime',
            'completed_at' => 'datetime',
            'start_odometer_km' => 'integer',
            'end_odometer_km' => 'integer',
        ];
    }

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class)->withTrashed();
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function returnBranch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'return_branch_id');
    }

    public function pickedUpBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'picked_up_by');
    }

    public function returnedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'returned_by');
    }

    public function completedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'completed_by');
    }

    public function inspections(): HasMany
    {
        return $this->hasMany(RentalInspection::class);
    }

    public function pickupInspection(): HasOne
    {
        return $this->hasOne(RentalInspection::class)->where('type', InspectionType::Pickup->value);
    }

    public function returnInspection(): HasOne
    {
        return $this->hasOne(RentalInspection::class)->where('type', InspectionType::Return->value);
    }

    public function damageReports(): HasMany
    {
        return $this->hasMany(RentalDamageReport::class);
    }

    public function charges(): HasMany
    {
        return $this->hasMany(RentalCharge::class);
    }

    public function scopeOpen(Builder $query): Builder
    {
        return $query->whereIn('status', RentalStatus::openValues());
    }

    /** Total biaya tambahan + denda, dalam string desimal (mis. "150000.00"). */
    public function totalCharges(): string
    {
        return number_format((float) $this->charges()->sum('amount'), 2, '.', '');
    }

    /** Jarak tempuh selama rental, null bila belum return. */
    public function distanceKm(): ?int
    {
        return $this->end_odometer_km === null ? null : $this->end_odometer_km - $this->start_odometer_km;
    }

    /** Terlambat bila dikembalikan (atau sampai sekarang belum kembali) melewati jadwal selesai. */
    public function isLate(): bool
    {
        return ($this->returned_at ?? now())->greaterThan($this->scheduled_end_at);
    }
}
