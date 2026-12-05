<?php

namespace App\Modules\Identity\Services;

use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerReview;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CustomerReviewService
{
    public function __construct(private readonly AuditLogger $audit) {}

    /**
     * Membuat review pelanggan.
     * Catatan integrasi: setelah modul Rental (Yusuf) terintegrasi di develop,
     * validasi bahwa rental_id berstatus COMPLETED milik customer terkait.
     */
    public function submit(Customer $customer, int $rating, ?string $reviewText = null, ?int $rentalId = null): CustomerReview
    {
        if ($rating < 1 || $rating > 5) {
            throw ValidationException::withMessages([
                'rating' => 'Rating harus bernilai antara 1 sampai 5.',
            ]);
        }

        if ($rentalId !== null) {
            $exists = CustomerReview::query()
                ->where('customer_id', $customer->id)
                ->where('rental_id', $rentalId)
                ->exists();

            if ($exists) {
                throw ValidationException::withMessages([
                    'rental_id' => 'Review untuk transaksi rental ini sudah pernah dikirim.',
                ]);
            }
        }

        return DB::transaction(function () use ($customer, $rating, $reviewText, $rentalId) {
            $review = CustomerReview::create([
                'customer_id' => $customer->id,
                'rental_id' => $rentalId,
                'rating' => $rating,
                'review_text' => $reviewText,
                'status' => 'published',
            ]);

            $this->audit->record(
                'customer.review.create',
                'identity',
                $review,
                new: [
                    'customer_id' => $customer->id,
                    'rental_id' => $rentalId,
                    'rating' => $rating,
                ],
                userId: $customer->user_id,
            );

            return $review;
        });
    }
}
