<?php

namespace App\Modules\Maintenance\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SparePart extends Model
{
    protected $table = 'spare_parts';

    protected $fillable = [
        'part_code',
        'name',
        'unit',
        'default_unit_cost',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'default_unit_cost' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function usages(): HasMany
    {
        return $this->hasMany(MaintenanceSparePartUsage::class, 'spare_part_id');
    }
}
