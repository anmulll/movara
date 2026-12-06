<?php

namespace App\Modules\Identity\Models;

use App\Models\User;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\MembershipStatus;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\Crypt;

class Customer extends Model
{
    protected $fillable = [
        'user_id',
        'identity_number_ciphertext',
        'identity_number_hash',
        'sim_number_ciphertext',
        'address',
        'verification_status',
        'account_status',
    ];

    protected $hidden = [
        'identity_number_ciphertext',
        'identity_number_hash',
        'sim_number_ciphertext',
    ];

    protected function casts(): array
    {
        return [
            'verification_status' => VerificationStatus::class,
            'account_status' => AccountStatus::class,
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(CustomerDocument::class);
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(CustomerMembership::class);
    }

    public function activeMembership(): HasOne
    {
        return $this->hasOne(CustomerMembership::class)
            ->where('status', MembershipStatus::Active->value)
            ->latestOfMany('valid_from');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(CustomerReview::class);
    }

    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }

    public function maskedIdentityNumber(): ?string
    {
        return $this->maskCiphertext($this->identity_number_ciphertext);
    }

    public function maskedSimNumber(): ?string
    {
        return $this->maskCiphertext($this->sim_number_ciphertext);
    }

    private function maskCiphertext(?string $ciphertext): ?string
    {
        if (! $ciphertext) {
            return null;
        }

        try {
            $plain = Crypt::decryptString($ciphertext);
        } catch (\Throwable) {
            return '****';
        }

        $len = strlen($plain);
        if ($len <= 4) {
            return str_repeat('*', $len);
        }

        return str_repeat('*', $len - 4).substr($plain, -4);
    }
}
