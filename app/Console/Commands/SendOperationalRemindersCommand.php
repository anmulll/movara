<?php

namespace App\Console\Commands;

use App\Modules\Notification\Models\Notification;
use App\Modules\Rental\Enums\RentalStatus;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use Illuminate\Console\Command;

class SendOperationalRemindersCommand extends Command
{
    protected $signature = 'movara:send-reminders';

    protected $description = 'Menandai pesanan kedaluwarsa dan mengirim pengingat otomatis (H-1 pengambilan & pengembalian)';

    public function handle(): int
    {
        $now = now();
        $expiredCount = 0;
        $pickupReminders = 0;
        $returnReminders = 0;

        // 1. Auto-expire pending_payment reservations whose hold_expires_at has passed
        $expiredReservations = Reservation::query()
            ->where('status', ReservationStatus::PendingPayment)
            ->whereNotNull('hold_expires_at')
            ->where('hold_expires_at', '<', $now)
            ->get();

        foreach ($expiredReservations as $res) {
            $res->update(['status' => ReservationStatus::Expired]);
            $expiredCount++;

            if ($res->created_by) {
                Notification::firstOrCreate(
                    ['idempotency_key' => "reminder-expired-{$res->id}"],
                    [
                        'recipient_user_id' => $res->created_by,
                        'event_code' => 'reservation_expired',
                        'title' => "Pesanan {$res->booking_code} Kedaluwarsa",
                        'body' => 'Batas waktu pembayaran telah terlewati sehingga pesanan otomatis kedaluwarsa. Anda dapat memesan ulang kapan saja.',
                        'related_type' => 'reservation',
                        'related_id' => $res->id,
                    ],
                );
            }
        }

        // 2. H-1 Pickup reminder for Confirmed reservations starting within the next 24 hours
        $upcomingPickups = Reservation::query()
            ->where('status', ReservationStatus::Confirmed)
            ->whereBetween('start_at', [$now, $now->copy()->addHours(24)])
            ->get();

        foreach ($upcomingPickups as $res) {
            if (! $res->created_by) {
                continue;
            }
            $created = Notification::firstOrCreate(
                ['idempotency_key' => "reminder-pickup-h1-{$res->id}"],
                [
                    'recipient_user_id' => $res->created_by,
                    'event_code' => 'pickup_reminder_h1',
                    'title' => "Pengingat Pengambilan Unit — {$res->booking_code}",
                    'body' => "Jadwal pengambilan mobil Anda dimulai pada {$res->start_at->format('d M Y H:i')}. Pastikan membawa KTP & SIM A asli.",
                    'related_type' => 'reservation',
                    'related_id' => $res->id,
                ],
            );
            if ($created->wasRecentlyCreated) {
                $pickupReminders++;
            }
        }

        // 3. H-3h Return reminder for active rentals due within the next 3 hours
        $dueReturns = RentalTransaction::query()
            ->with('customer:id,user_id')
            ->where('status', RentalStatus::Active)
            ->whereBetween('scheduled_end_at', [$now, $now->copy()->addHours(3)])
            ->get();

        foreach ($dueReturns as $rental) {
            $recipientId = $rental->customer?->user_id;
            if (! $recipientId) {
                continue;
            }
            $created = Notification::firstOrCreate(
                ['idempotency_key' => "reminder-return-h3-{$rental->id}"],
                [
                    'recipient_user_id' => $recipientId,
                    'event_code' => 'return_reminder_h3',
                    'title' => "Pengingat Pengembalian Unit — {$rental->rental_code}",
                    'body' => "Waktu pengembalian unit dijadwalkan pada {$rental->scheduled_end_at->format('d M Y H:i')}. Hubungi cabang jika memerlukan perpanjangan.",
                    'related_type' => 'rental',
                    'related_id' => $rental->id,
                ],
            );
            if ($created->wasRecentlyCreated) {
                $returnReminders++;
            }
        }

        $this->info("Selesai: {$expiredCount} kedaluwarsa, {$pickupReminders} pengingat ambil, {$returnReminders} pengingat kembali.");

        return self::SUCCESS;
    }
}
