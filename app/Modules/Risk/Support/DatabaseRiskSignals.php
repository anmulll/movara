<?php

namespace App\Modules\Risk\Support;

use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Models\Payment;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerDocument;
use App\Modules\Rental\Enums\DamageSeverity;
use App\Modules\Rental\Models\RentalDamageReport;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Contracts\RiskSignals;

/**
 * Sinyal risiko nyata dari modul Customer, Reservation, Billing, dan Rental (D-18).
 * Seluruh 5 faktor risiko PR-009 kini bersumber dari data operasional nyata.
 */
class DatabaseRiskSignals implements RiskSignals
{
    public function normalizedScores(int $customerId, ?int $reservationId = null): array
    {
        $recentBookings = Reservation::query()
            ->where('customer_id', $customerId)
            ->where('created_at', '>=', now()->subDays(7))
            ->whereNotIn('status', [ReservationStatus::Cancelled->value, ReservationStatus::Expired->value])
            ->when($reservationId !== null, fn ($q) => $q->where('id', '!=', $reservationId))
            ->count();

        $multiRentalScore = match (true) {
            $recentBookings >= 3 => 100,
            $recentBookings === 2 => 60,
            $recentBookings === 1 => 25,
            default => 0,
        };

        $customer = Customer::query()->find($customerId);
        $hasRejectedDoc = CustomerDocument::query()
            ->where('customer_id', $customerId)
            ->where('verification_status', VerificationStatus::Rejected->value)
            ->exists();

        $identityScore = match (true) {
            $customer === null => 100,
            $customer->account_status !== AccountStatus::Active => 100,
            $hasRejectedDoc => 80,
            $customer->verification_status !== VerificationStatus::Verified => 70,
            default => 0,
        };

        $failedPayments = Payment::query()
            ->join('invoices', 'invoices.id', '=', 'payments.invoice_id')
            ->where('invoices.customer_id', $customerId)
            ->where('payments.status', PaymentStatus::Failed->value)
            ->where('payments.created_at', '>=', now()->subDays(30))
            ->count();

        $paymentScore = match (true) {
            $failedPayments >= 3 => 100,
            $failedPayments === 2 => 70,
            $failedPayments === 1 => 35,
            default => 0,
        };

        $lateReturns = RentalTransaction::query()
            ->where('customer_id', $customerId)
            ->where(function ($q) {
                $q->whereColumn('returned_at', '>', 'scheduled_end_at')
                    ->orWhere(fn ($q2) => $q2->whereNull('returned_at')->where('scheduled_end_at', '<', now()));
            })
            ->count();

        $lateReturnScore = match (true) {
            $lateReturns >= 3 => 100,
            $lateReturns === 2 => 75,
            $lateReturns === 1 => 45,
            default => 0,
        };

        $damageSeverities = RentalDamageReport::query()
            ->join('rental_transactions', 'rental_transactions.id', '=', 'rental_damage_reports.rental_transaction_id')
            ->where('rental_transactions.customer_id', $customerId)
            ->pluck('rental_damage_reports.severity');

        $hasMajorDamage = $damageSeverities->contains(fn ($s) => $s === DamageSeverity::Major || $s === DamageSeverity::Major->value);
        $damageScore = match (true) {
            $hasMajorDamage => 100,
            $damageSeverities->count() >= 2 => 75,
            $damageSeverities->count() === 1 => 40,
            default => 0,
        };

        return [
            'multiple_rental_pattern' => $multiRentalScore,
            'identity_inconsistency' => $identityScore,
            'late_return_history' => $lateReturnScore,
            'damage_history' => $damageScore,
            'suspicious_payment' => $paymentScore,
        ];
    }
}
