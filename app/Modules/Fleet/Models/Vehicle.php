<?php

namespace App\Modules\Fleet\Models;

use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleCondition;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Rental\Models\RentalTransaction;
use App\Shared\Support\Concerns\ScopedByBranch;
use Database\Factories\VehicleFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Vehicle extends Model
{
    use HasFactory;
    use ScopedByBranch;
    use SoftDeletes;

    /**
     * 'status' sengaja TIDAK fillable: perubahan status wajib lewat service
     * ChangeVehicleStatus agar histori & audit selalu tercatat.
     */
    protected $fillable = [
        'vehicle_code', 'plate_number', 'vehicle_category_id', 'branch_id',
        'brand', 'model', 'year', 'type', 'transmission', 'seat_capacity', 'color',
        'daily_rate', 'condition', 'odometer_km', 'current_location',
        'next_maintenance_date', 'next_maintenance_km', 'notes',
    ];

    protected $attributes = [
        'status' => 'available',
        'condition' => 'good',
        'odometer_km' => 0,
    ];

    protected static function newFactory(): VehicleFactory
    {
        return VehicleFactory::new();
    }

    protected function casts(): array
    {
        return [
            'status' => VehicleStatus::class,
            'condition' => VehicleCondition::class,
            'year' => 'integer',
            'seat_capacity' => 'integer',
            'odometer_km' => 'integer',
            'next_maintenance_km' => 'integer',
            'daily_rate' => 'decimal:2',
            'next_maintenance_date' => 'date',
        ];
    }

    /** Nomor polisi disimpan seragam: huruf besar tanpa spasi, mis. "DD 1234 AB" -> "DD1234AB". */
    protected function plateNumber(): Attribute
    {
        return Attribute::make(
            set: fn (?string $value) => $value === null ? null : strtoupper(preg_replace('/\s+/', '', $value)),
        );
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(VehicleCategory::class, 'vehicle_category_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(VehicleStatusHistory::class)->latest('changed_at');
    }

    /** Histori penggunaan/rental kendaraan (PR-004), terbaru di atas. */
    public function rentalTransactions(): HasMany
    {
        return $this->hasMany(RentalTransaction::class)->latest('picked_up_at');
    }

    /** Harga sewa efektif: harga kendaraan, atau harga dasar kategori bila kosong. */
    public function effectiveDailyRate(): ?string
    {
        return $this->daily_rate ?? $this->category?->base_daily_rate;
    }

    /** Layak secara status & kondisi. Cek maintenance (Shalom) & bentrok jadwal ada di service eligibility. */
    public function isOperational(): bool
    {
        return ! $this->status->blocksRental() && $this->condition->isRoadworthy();
    }

    public function scopeOperational(Builder $query): Builder
    {
        return $query
            ->whereNotIn('status', [VehicleStatus::Maintenance->value, VehicleStatus::Lost->value])
            ->where('condition', '!=', VehicleCondition::MajorDamage->value);
    }
}
