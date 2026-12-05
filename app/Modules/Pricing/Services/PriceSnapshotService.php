<?php

namespace App\Modules\Pricing\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Pricing\Exceptions\PricingException;
use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Pricing\Models\ReservationPriceComponent;
use App\Modules\Pricing\Support\PriceBreakdown;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Support\Facades\DB;

/** FR-PRC-006: snapshot harga tidak berubah meski rule baru dibuat. */
class PriceSnapshotService
{
    public function __construct(private AuditLogger $audit) {}

    public function store(Reservation $reservation, PriceBreakdown $breakdown, PricingRuleSet $rules, ?int $actorId = null): void
    {
        DB::transaction(function () use ($reservation, $breakdown, $rules, $actorId) {
            if (ReservationPriceComponent::where('reservation_id', $reservation->id)->exists()) {
                throw PricingException::alreadySnapshotted();
            }

            foreach ($breakdown->components as $c) {
                ReservationPriceComponent::create([
                    'reservation_id' => $reservation->id,
                    'pricing_rule_set_id' => $rules->id,
                    'component_code' => $c['code'],
                    'base_amount' => $c['base_amount'],
                    'multiplier' => $c['multiplier'],
                    'quantity' => $c['quantity'],
                    'amount' => $c['amount'],
                    'metadata_json' => $c['metadata'] ?: null,
                ]);
            }

            $reservation->update(['quoted_total' => $breakdown->total, 'currency' => $breakdown->currency]);

            $this->audit->record('pricing.snapshot', 'pricing', $reservation, new: ['total' => $breakdown->total, 'rule_set_version' => $rules->version], userId: $actorId, branchId: $reservation->branch_id);
        });
    }
}
