<?php

namespace App\Modules\Billing\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Exceptions\BillingException;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\InvoiceItem;
use App\Modules\Pricing\Models\ReservationPriceComponent;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CreateInvoiceForReservation
{
    public function __construct(
        private AuditLogger $audit,
    ) {}

    public function handle(
        int $reservationId,
        ?int $actorId = null,
        ?string $overrideAmount = null,
    ): Invoice {
        return DB::transaction(function () use ($reservationId, $actorId, $overrideAmount) {
            $reservation = Reservation::query()->lockForUpdate()->findOrFail($reservationId);

            if (in_array($reservation->status, [ReservationStatus::Cancelled, ReservationStatus::Expired], true)) {
                throw BillingException::reservationNotPayable();
            }

            // Kembalikan invoice aktif yang sudah ada (cegah invoice ganda per reservasi).
            $existing = Invoice::query()
                ->where('reservation_id', $reservation->id)
                ->whereIn('status', [InvoiceStatus::Unpaid->value, InvoiceStatus::Paid->value])
                ->latest('id')
                ->first();

            if ($existing !== null) {
                return $existing->load(['items', 'payments']);
            }

            $components = ReservationPriceComponent::query()
                ->where('reservation_id', $reservation->id)
                ->orderBy('id')
                ->get();

            $subtotal = '0.00';
            $discountTotal = '0.00';
            $additionalCharges = '0.00';
            $itemsPayload = [];

            if ($components->isNotEmpty()) {
                $totalAmount = '0.00';
                foreach ($components as $component) {
                    $amount = number_format((float) $component->amount, 2, '.', '');
                    $totalAmount = bcadd($totalAmount, $amount, 2);

                    if ($component->component_code === 'membership_discount' || bccomp($amount, '0.00', 2) < 0) {
                        $discountTotal = bcadd($discountTotal, ltrim($amount, '-'), 2);
                    } elseif (str_starts_with($component->component_code, 'additional_charge:')) {
                        $additionalCharges = bcadd($additionalCharges, $amount, 2);
                    } else {
                        $subtotal = bcadd($subtotal, $amount, 2);
                    }

                    $itemsPayload[] = [
                        'source_type' => 'pricing_component',
                        'source_id' => $component->id,
                        'description' => $this->describeComponent($component->component_code),
                        'quantity' => (float) $component->quantity > 0 ? $component->quantity : 1,
                        'unit_amount' => $component->base_amount,
                        'line_total' => $amount,
                    ];
                }

                if ($reservation->quoted_total !== null && bccomp((string) $reservation->quoted_total, '0.00', 2) > 0) {
                    $totalAmount = number_format((float) $reservation->quoted_total, 2, '.', '');
                }

                if ($reservation->promo_code && (float) ($reservation->promo_discount ?? 0) > 0) {
                    $promoAmt = number_format((float) $reservation->promo_discount, 2, '.', '');
                    $discountTotal = bcadd($discountTotal, $promoAmt, 2);
                    $itemsPayload[] = [
                        'source_type' => 'promo_voucher',
                        'source_id' => $reservation->id,
                        'description' => "Voucher Promo ({$reservation->promo_code})",
                        'quantity' => 1,
                        'unit_amount' => '-'.$promoAmt,
                        'line_total' => '-'.$promoAmt,
                    ];
                }
            } else {
                $rawAmount = $reservation->quoted_total ?? $overrideAmount;
                if ($rawAmount === null || bccomp((string) $rawAmount, '0.00', 2) <= 0) {
                    throw BillingException::missingReservationAmount();
                }

                $totalAmount = number_format((float) $rawAmount, 2, '.', '');
                $subtotal = $totalAmount;

                $itemsPayload[] = [
                    'source_type' => 'reservation',
                    'source_id' => $reservation->id,
                    'description' => "Biaya Sewa Kendaraan ({$reservation->booking_code})",
                    'quantity' => 1,
                    'unit_amount' => $totalAmount,
                    'line_total' => $totalAmount,
                ];
            }

            if (bccomp($totalAmount, '0.00', 2) <= 0) {
                throw BillingException::invalidAmount();
            }

            $invoice = $this->persistInvoice(
                reservation: $reservation,
                subtotal: $subtotal,
                discountTotal: $discountTotal,
                additionalCharges: $additionalCharges,
                totalAmount: $totalAmount,
                actorId: $actorId,
            );

            foreach ($itemsPayload as $item) {
                InvoiceItem::create([
                    'invoice_id' => $invoice->id,
                    ...$item,
                ]);
            }

            $this->audit->record(
                action: 'billing.invoice.create',
                module: 'billing',
                subject: $invoice,
                new: $invoice->only(['invoice_number', 'reservation_id', 'total_amount', 'currency', 'status']),
                userId: $actorId,
                branchId: $invoice->branch_id,
            );

            return $invoice->load(['items', 'payments']);
        });
    }

    private function persistInvoice(
        Reservation $reservation,
        string $subtotal,
        string $discountTotal,
        string $additionalCharges,
        string $totalAmount,
        ?int $actorId,
    ): Invoice {
        $dueAt = $reservation->hold_expires_at
            ?? now()->addMinutes(max(5, (int) config('doku.payment_due_minutes', 60)));

        for ($i = 0; $i < 5; $i++) {
            try {
                return Invoice::create([
                    'invoice_number' => 'INV-'.now()->format('ymd').'-'.Str::upper(Str::random(6)),
                    'customer_id' => $reservation->customer_id,
                    'reservation_id' => $reservation->id,
                    'rental_id' => null,
                    'branch_id' => $reservation->branch_id,
                    'subtotal' => $subtotal,
                    'discount_total' => $discountTotal,
                    'additional_charges' => $additionalCharges,
                    'total_amount' => $totalAmount,
                    'currency' => $reservation->currency ?: 'IDR',
                    'status' => InvoiceStatus::Unpaid,
                    'issued_at' => now(),
                    'due_at' => $dueAt,
                    'created_by' => $actorId ?? $reservation->created_by,
                ]);
            } catch (UniqueConstraintViolationException) {
                // Nomor invoice bentrok: ulangi dengan sufiks acak baru.
            }
        }

        throw new \RuntimeException('Gagal membuat nomor invoice unik.');
    }

    private function describeComponent(string $code): string
    {
        return match (true) {
            $code === 'base_price' => 'Harga Dasar Rental',
            $code === 'demand_multiplier' => 'Penyesuaian Permintaan',
            $code === 'season_multiplier' => 'Penyesuaian Musim',
            $code === 'risk_multiplier' => 'Penyesuaian Risiko',
            $code === 'membership_discount' => 'Diskon Membership',
            $code === 'rounding' => 'Pembulatan Harga',
            str_starts_with($code, 'additional_charge:') => 'Biaya Tambahan: '.str_replace('additional_charge:', '', $code),
            default => $code,
        };
    }
}
