<?php

namespace App\Modules\Risk\Support;

use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Models\Payment;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerDocument;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Shared\Support\Contracts\RiskSignals;

/**
 * Sinyal risiko nyata dari modul Customer, Reservation, dan Billing (D-18).
 * Faktor late_return_history & damage_history bernilai null sampai modul Rental (Yusuf 202) tersedia.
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

        return [
            'multiple_rental_pattern' => $multiRentalScore,
            'identity_inconsistency' => $identityScore,
            'suspicious_payment' => $paymentScore,
            // late_return_history & damage_history menunggu modul Rental (Yusuf 202)
        ];
    }
}
