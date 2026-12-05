<?php

namespace App\Modules\Identity\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CustomerProfileService
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function getOrCreateForUser(User $user): Customer
    {
        return Customer::firstOrCreate(
            ['user_id' => $user->id],
            [
                'verification_status' => VerificationStatus::Unverified->value,
                'account_status' => AccountStatus::Active->value,
            ],
        );
    }

    /**
     * @param array{name?: string, phone?: string|null, address?: string|null, identity_number?: string|null, sim_number?: string|null} $data
     */
    public function updateProfile(Customer $customer, array $data, ?User $actor = null): Customer
    {
        return DB::transaction(function () use ($customer, $data, $actor) {
            $oldAudit = [
                'address' => $customer->address,
                'has_identity_number' => $customer->identity_number_ciphertext !== null,
                'has_sim_number' => $customer->sim_number_ciphertext !== null,
            ];

            if (array_key_exists('name', $data) || array_key_exists('phone', $data)) {
                $customer->user->fill(array_filter([
                    'name' => $data['name'] ?? null,
                    'phone' => $data['phone'] ?? null,
                ], fn ($v) => $v !== null));
                if (array_key_exists('phone', $data) && $data['phone'] === null) {
                    $customer->user->phone = null;
                }
                $customer->user->save();
            }

            if (array_key_exists('address', $data)) {
                $customer->address = $data['address'];
            }

            if (! empty($data['identity_number'])) {
                $normalized = preg_replace('/\s+/', '', trim((string) $data['identity_number']));
                $hash = $this->hashIdentityNumber($normalized);

                $duplicate = Customer::query()
                    ->where('identity_number_hash', $hash)
                    ->where('id', '!=', $customer->id)
                    ->exists();

                if ($duplicate) {
                    throw ValidationException::withMessages([
                        'identity_number' => 'Nomor identitas sudah terdaftar pada akun pelanggan lain.',
                    ]);
                }

                $customer->identity_number_ciphertext = Crypt::encryptString($normalized);
                $customer->identity_number_hash = $hash;
            }

            if (! empty($data['sim_number'])) {
                $normalizedSim = preg_replace('/\s+/', '', trim((string) $data['sim_number']));
                $customer->sim_number_ciphertext = Crypt::encryptString($normalizedSim);
            }

            $customer->save();

            $this->audit->record(
                'customer.profile.update',
                'identity',
                $customer,
                old: $oldAudit,
                new: [
                    'address' => $customer->address,
                    'has_identity_number' => $customer->identity_number_ciphertext !== null,
                    'has_sim_number' => $customer->sim_number_ciphertext !== null,
                ],
                userId: $actor?->id,
            );

            return $customer->fresh(['user', 'documents.mediaAttachment', 'activeMembership.level']);
        });
    }

    public function hashIdentityNumber(string $normalizedIdentityNumber): string
    {
        return hash_hmac('sha256', $normalizedIdentityNumber, (string) config('app.key'));
    }
}
