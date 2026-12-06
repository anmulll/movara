<?php

namespace App\Modules\Identity\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\MembershipStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerMembership;
use App\Modules\Identity\Models\MembershipLevel;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

class CustomerMembershipService
{
    public function __construct(private readonly AuditLogger $audit) {}

    public function assignLevel(
        Customer $customer,
        MembershipLevel $level,
        User $actor,
        ?CarbonInterface $validUntil = null,
        ?string $notes = null,
    ): CustomerMembership {
        return DB::transaction(function () use ($customer, $level, $actor, $validUntil, $notes) {
            $now = now();
            $previous = $customer->memberships()
                ->where('status', MembershipStatus::Active->value)
                ->get();

            foreach ($previous as $item) {
                $item->status = MembershipStatus::Superseded;
                $item->valid_until = $item->valid_until ?? $now;
                $item->save();
            }

            $membership = CustomerMembership::create([
                'customer_id' => $customer->id,
                'membership_level_id' => $level->id,
                'valid_from' => $now,
                'valid_until' => $validUntil,
                'status' => MembershipStatus::Active->value,
                'assigned_by' => $actor->id,
                'notes' => $notes,
            ]);

            $this->audit->record(
                'customer.membership.assign',
                'identity',
                $membership,
                old: ['previous_level_ids' => $previous->pluck('membership_level_id')->all()],
                new: [
                    'customer_id' => $customer->id,
                    'membership_level_id' => $level->id,
                    'level_code' => $level->code,
                ],
                userId: $actor->id,
            );

            return $membership->load('level');
        });
    }

    public function updateAccountStatus(Customer $customer, AccountStatus $status, User $actor, ?string $reason = null): Customer
    {
        return DB::transaction(function () use ($customer, $status, $actor, $reason) {
            $old = $customer->account_status->value;
            $customer->account_status = $status;
            $customer->save();

            $this->audit->record(
                'customer.account_status.update',
                'identity',
                $customer,
                old: ['account_status' => $old],
                new: ['account_status' => $status->value, 'reason' => $reason],
                userId: $actor->id,
            );

            return $customer->fresh();
        });
    }
}
