<?php

namespace App\Modules\Identity\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MembershipLevel extends Model
{
    protected $fillable = [
        'code',
        'name',
        'discount_rate',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'discount_rate' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function customerMemberships(): HasMany
    {
        return $this->hasMany(CustomerMembership::class);
    }
}
