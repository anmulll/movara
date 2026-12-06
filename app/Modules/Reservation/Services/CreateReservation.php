<?php

namespace App\Modules\Reservation\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Models\Customer;
use App\Modules\Pricing\Exceptions\PricingException;
use App\Modules\Pricing\Services\PriceSnapshotService;
use App\Modules\Pricing\Services\PricingCalculator;
use App\Modules\Pricing\Services\PricingRuleService;
use App\Modules\Pricing\Services\PromoVoucherService;
use App\Modules\Pricing\Support\PriceInput;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Exceptions\ReservationException;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Risk\Exceptions\RiskException;
use App\Modules\Risk\Services\RiskEvaluator;
use App\Shared\Support\Contracts\CustomerEligibility;
use Carbon\CarbonInterface;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Str;

class CreateReservation
{
    public function __construct(
        private AvailabilityService $availability,
        private VehicleLock $lock,
        private CustomerEligibility $customers,
        private AuditLogger $audit,
        private ReservationHistory $history,
        private PricingCalculator $pricing,
        private PricingRuleService $pricingRules,
        private PriceSnapshotService $snapshots,
        private RiskEvaluator $risk,
    ) {}

    public function handle(
        int $customerId,
        int $vehicleId,
        int $pickupBranchId,
        ?int $returnBranchId,
        CarbonInterface $start,
        CarbonInterface $end,
        ?int $actorId = null,
        ?string $promoCode = null,
    ): Reservation {
        if ($end->lessThanOrEqualTo($start) || $start->lt(now()->subMinute())) {
            throw ReservationException::invalidPeriod();
        }

        if (! $this->customers->isEligible($customerId)) {
            throw ReservationException::customerNotEligible();
        }

        return $this->lock->transaction($vehicleId, function () use (
            $customerId, $vehicleId, $pickupBranchId, $returnBranchId, $start, $end, $actorId, $promoCode
        ) {
            if (! $this->availability->isAvailable($vehicleId, $start, $end)) {
                throw ReservationException::vehicleUnavailable();
            }

            $reservation = $this->persist(
                $customerId, $vehicleId, $pickupBranchId, $returnBranchId, $start, $end, $actorId
            );

            $this->history->record($reservation, null, ReservationStatus::PendingPayment, 'Booking dibuat', $actorId);

            $riskLevel = $this->evaluateRisk($reservation, $customerId, $actorId);
            $this->applyPricingSnapshot($reservation, $vehicleId, $customerId, $start, $end, $riskLevel, $actorId);

            if ($promoCode !== null && trim($promoCode) !== '') {
                $reservation->refresh();
                $durationDays = max(1, (int) ceil($start->diffInMinutes($end) / 1440));
                $currentTotal = (float) ($reservation->quoted_total ?? 0);
                if ($currentTotal > 0) {
                    $result = app(PromoVoucherService::class)->evaluate($promoCode, $durationDays, $currentTotal);
                    $voucher = $result['voucher'];
                    $discount = $result['discount_amount'];
                    $reservation->update([
                        'promo_code' => $voucher->code,
                        'promo_discount' => $discount,
                        'quoted_total' => max(0, $currentTotal - $discount),
                    ]);
                    $voucher->increment('used_count');
                }
            }

            $this->audit->record(
                'reservation.create', 'reservation', $reservation,
                new: $reservation->only(['booking_code', 'customer_id', 'vehicle_id', 'start_at', 'end_at', 'status', 'quoted_total']),
                userId: $actorId, branchId: $pickupBranchId,
            );

            return $reservation->fresh();
        });
    }

    private function evaluateRisk(Reservation $reservation, int $customerId, ?int $actorId): ?string
    {
        try {
            $assessment = $this->risk->assess($customerId, $reservation->id, $actorId);
        } catch (RiskException) {
            return null;
        }

        if ($assessment->risk_level === 'CRITICAL') {
            $reservation->update(['status' => ReservationStatus::OnHold, 'hold_expires_at' => null]);
            $this->history->record(
                $reservation,
                ReservationStatus::PendingPayment,
                ReservationStatus::OnHold,
                'Ditahan otomatis karena risk level CRITICAL',
                $actorId,
            );
        }

        return $assessment->risk_level;
    }

    private function applyPricingSnapshot(
        Reservation $reservation,
        int $vehicleId,
        int $customerId,
        CarbonInterface $start,
        CarbonInterface $end,
        ?string $riskLevel,
        ?int $actorId,
    ): void {
        $vehicle = Vehicle::query()->with('category')->find($vehicleId);
        $rate = $vehicle?->effectiveDailyRate();
        if ($rate === null || bccomp((string) $rate, '0', 2) <= 0) {
            return;
        }

        try {
            $rules = $this->pricingRules->active();
        } catch (PricingException) {
            return;
        }

        $customer = Customer::query()->with('activeMembership.level')->find($customerId);
        $discountPercent = $customer?->activeMembership?->level?->discount_rate ?? '0';
        $discountRate = bcdiv((string) $discountPercent, '100', 4);

        $breakdown = $this->pricing->calculate(
            new PriceInput((string) $rate, $start, $end, $discountRate, [], $riskLevel),
            $rules,
        );

        $this->snapshots->store($reservation, $breakdown, $rules, $actorId);
    }

    private function persist(int $customerId, int $vehicleId, int $pickupBranchId, ?int $returnBranchId, CarbonInterface $start, CarbonInterface $end, ?int $actorId): Reservation
    {
        for ($i = 0; $i < 5; $i++) {
            try {
                return Reservation::create([
                    'booking_code' => 'MVR-'.now()->format('ymd').'-'.Str::upper(Str::random(6)),
                    'customer_id' => $customerId,
                    'vehicle_id' => $vehicleId,
                    'branch_id' => $pickupBranchId,
                    'return_branch_id' => $returnBranchId ?? $pickupBranchId,
                    'created_by' => $actorId,
                    'start_at' => $start,
                    'end_at' => $end,
                    'status' => ReservationStatus::PendingPayment,
                    'hold_expires_at' => now()->addMinutes((int) config('reservation.hold_minutes')),
                ]);
            } catch (UniqueConstraintViolationException) {
                // kode booking bentrok: coba lagi dengan kode baru
            }
        }

        throw new \RuntimeException('Gagal membuat kode booking unik.');
    }
}
