<?php

namespace App\Modules\Fleet\Models;

use Database\Factories\VehicleCategoryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VehicleCategory extends Model
{
    use HasFactory;

    protected static function newFactory(): VehicleCategoryFactory
    {
        return VehicleCategoryFactory::new();
    }
    
    protected $fillable = ['code', 'name', 'description', 'base_daily_rate', 'is_active'];

    protected function casts(): array
    {
        return [
            'base_daily_rate' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }
}
