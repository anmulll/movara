<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\InvoiceItem;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Models\Customer;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Models\SparePart;
use App\Modules\Notification\Models\Notification;
use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Pricing\Models\PromoVoucher;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Risk\Models\RiskAssessment;
use App\Modules\Risk\Models\RiskAssessmentFactor;
use App\Modules\Risk\Models\RiskRuleSet;
use Illuminate\Database\Seeder;

/**
 * Data transaksi operasional demo (reservasi, tagihan, perawatan, risiko, notifikasi)
 * untuk lingkungan LOKAL / STAGING saja. Aman dijalankan berulang (idempoten).
 */
class OperationalDemoSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction() || app()->runningUnitTests()) {
            return;
        }

        $mks = Branch::where('code', 'MKS')->first();
        $gwa = Branch::where('code', 'GWA')->first();
        $customerUser = User::where('email', 'customer@movara.test')->first();
        $adminUser = User::where('email', 'admin@movara.test')->first();
        $financeUser = User::where('email', 'finance@movara.test')->first();
        $teknisiUser = User::where('email', 'teknisi@movara.test')->first();
        $managerUser = User::where('email', 'manager@movara.test')->first();

        if (! $mks || ! $customerUser) {
            return;
        }

        $customer = Customer::where('user_id', $customerUser->id)->first();
        if (! $customer) {
            return;
        }

        $avanza = Vehicle::where('vehicle_code', 'MKS-0001')->first();
        $fortuner = Vehicle::where('vehicle_code', 'MKS-0002')->first();
        $brio = Vehicle::where('vehicle_code', 'MKS-0003')->first();
        $xpander = Vehicle::where('vehicle_code', 'MKS-0004')->first();
        $xenia = Vehicle::where('vehicle_code', 'GWA-0001')->first();

        if (! $avanza || ! $fortuner || ! $brio || ! $xpander) {
            return;
        }

        // 1. Reservasi & Tagihan Demo (Lunas & Menunggu Pembayaran)
        $resConfirmed = Reservation::firstOrCreate(
            ['booking_code' => 'MVR-DEMO-001'],
            [
                'customer_id' => $customer->id,
                'vehicle_id' => $avanza->id,
                'branch_id' => $mks->id,
                'return_branch_id' => $mks->id,
                'created_by' => $customerUser->id,
                'start_at' => now()->addHours(2),
                'end_at' => now()->addDays(3)->addHours(2),
                'status' => ReservationStatus::Confirmed,
                'quoted_total' => 1050000,
                'currency' => 'IDR',
            ],
        );

        $invPaid1 = Invoice::firstOrCreate(
            ['invoice_number' => 'INV-DEMO-2026-001'],
            [
                'customer_id' => $customer->id,
                'reservation_id' => $resConfirmed->id,
                'branch_id' => $mks->id,
                'subtotal' => 1050000,
                'discount_total' => 0,
                'additional_charges' => 0,
                'total_amount' => 1050000,
                'currency' => 'IDR',
                'status' => InvoiceStatus::Paid,
                'issued_at' => now()->subDay(),
                'due_at' => now()->subHours(18),
                'paid_at' => now()->subHours(20),
                'created_by' => $customerUser->id,
            ],
        );

        InvoiceItem::firstOrCreate(
            ['invoice_id' => $invPaid1->id, 'source_type' => 'reservation', 'source_id' => $resConfirmed->id],
            [
                'description' => 'Sewa Toyota Avanza (3 hari)',
                'quantity' => 3,
                'unit_amount' => 350000,
                'line_total' => 1050000,
            ],
        );

        $resPast = Reservation::firstOrCreate(
            ['booking_code' => 'MVR-DEMO-002'],
            [
                'customer_id' => $customer->id,
                'vehicle_id' => $fortuner->id,
                'branch_id' => $mks->id,
                'return_branch_id' => $mks->id,
                'created_by' => $customerUser->id,
                'start_at' => now()->subDays(10),
                'end_at' => now()->subDays(7),
                'status' => ReservationStatus::Confirmed,
                'quoted_total' => 1650000,
                'currency' => 'IDR',
            ],
        );

        $invPaid2 = Invoice::firstOrCreate(
            ['invoice_number' => 'INV-DEMO-2026-002'],
            [
                'customer_id' => $customer->id,
                'reservation_id' => $resPast->id,
                'branch_id' => $mks->id,
                'subtotal' => 1650000,
                'discount_total' => 0,
                'additional_charges' => 0,
                'total_amount' => 1650000,
                'currency' => 'IDR',
                'status' => InvoiceStatus::Paid,
                'issued_at' => now()->subDays(11),
                'due_at' => now()->subDays(10),
                'paid_at' => now()->subDays(11)->addHours(1),
                'created_by' => $customerUser->id,
            ],
        );

        InvoiceItem::firstOrCreate(
            ['invoice_id' => $invPaid2->id, 'source_type' => 'reservation', 'source_id' => $resPast->id],
            [
                'description' => 'Sewa Toyota Fortuner (3 hari)',
                'quantity' => 3,
                'unit_amount' => 550000,
                'line_total' => 1650000,
            ],
        );

        $resPending = Reservation::firstOrCreate(
            ['booking_code' => 'MVR-DEMO-003'],
            [
                'customer_id' => $customer->id,
                'vehicle_id' => ($xenia ?? $xpander)->id,
                'branch_id' => ($gwa ?? $mks)->id,
                'return_branch_id' => ($gwa ?? $mks)->id,
                'created_by' => $customerUser->id,
                'start_at' => now()->addDays(5),
                'end_at' => now()->addDays(7),
                'status' => ReservationStatus::PendingPayment,
                'quoted_total' => 700000,
                'currency' => 'IDR',
                'hold_expires_at' => now()->addHours(12),
            ],
        );

        $invUnpaid = Invoice::firstOrCreate(
            ['invoice_number' => 'INV-DEMO-2026-003'],
            [
                'customer_id' => $customer->id,
                'reservation_id' => $resPending->id,
                'branch_id' => ($gwa ?? $mks)->id,
                'subtotal' => 700000,
                'discount_total' => 0,
                'additional_charges' => 0,
                'total_amount' => 700000,
                'currency' => 'IDR',
                'status' => InvoiceStatus::Unpaid,
                'issued_at' => now()->subHours(2),
                'due_at' => now()->addHours(12),
                'created_by' => $customerUser->id,
            ],
        );

        InvoiceItem::firstOrCreate(
            ['invoice_id' => $invUnpaid->id, 'source_type' => 'reservation', 'source_id' => $resPending->id],
            [
                'description' => 'Sewa Daihatsu Xenia (2 hari)',
                'quantity' => 2,
                'unit_amount' => 350000,
                'line_total' => 700000,
            ],
        );

        // 2. Katalog Suku Cadang, Jadwal Servis & Tugas Bengkel Demo
        $spareParts = [
            ['part_code' => 'OLI-5W30', 'name' => 'Oli Mesin Sintetik 5W-30', 'unit' => 'liter', 'default_unit_cost' => 115000, 'is_active' => true],
            ['part_code' => 'FLT-OLI', 'name' => 'Filter Oli Standar', 'unit' => 'pcs', 'default_unit_cost' => 65000, 'is_active' => true],
            ['part_code' => 'KMP-REM', 'name' => 'Kampas Rem Depan', 'unit' => 'set', 'default_unit_cost' => 320000, 'is_active' => true],
        ];
        foreach ($spareParts as $sp) {
            SparePart::firstOrCreate(['part_code' => $sp['part_code']], $sp);
        }

        MaintenanceSchedule::firstOrCreate(
            ['vehicle_id' => $xpander->id, 'maintenance_type' => 'Servis Berkala 60.000 km'],
            [
                'branch_id' => $mks->id,
                'interval_days' => 90,
                'interval_km' => 10000,
                'due_date' => now()->subDays(2),
                'due_odometer_km' => 60000,
                'last_known_odometer_km' => 61000,
                'status' => 'due',
                'notes' => 'Perlu penggantian oli mesin, filter oli, dan pengecekan kampas rem.',
                'created_by' => $managerUser?->id,
            ],
        );

        MaintenanceSchedule::firstOrCreate(
            ['vehicle_id' => $avanza->id, 'maintenance_type' => 'Servis Rutin 20.000 km'],
            [
                'branch_id' => $mks->id,
                'interval_days' => 90,
                'interval_km' => 5000,
                'due_date' => now()->addDays(14),
                'due_odometer_km' => 20000,
                'last_known_odometer_km' => 15200,
                'status' => 'upcoming',
                'notes' => 'Jadwal pengecekan berkala berikutnya.',
                'created_by' => $managerUser?->id,
            ],
        );

        MaintenanceWorkOrder::firstOrCreate(
            ['work_order_number' => 'WO-DEMO-2026-001'],
            [
                'vehicle_id' => $brio->id,
                'branch_id' => $mks->id,
                'maintenance_type' => 'corrective',
                'source_type' => 'manual',
                'title' => 'Pengecekan AC & Penggantian Filter Kabin',
                'description' => 'Pendingin kabin kurang optimal saat operasional siang hari.',
                'priority' => 'high',
                'status' => 'in_progress',
                'assigned_technician_id' => $teknisiUser?->id,
                'opened_by' => $adminUser?->id,
                'opened_at' => now()->subHours(5),
                'started_at' => now()->subHours(3),
                'odometer_at_service' => 5300,
                'labor_cost' => 150000,
                'parts_cost' => 120000,
                'total_cost' => 270000,
            ],
        );

        MaintenanceWorkOrder::firstOrCreate(
            ['work_order_number' => 'WO-DEMO-2026-002'],
            [
                'vehicle_id' => $fortuner->id,
                'branch_id' => $mks->id,
                'maintenance_type' => 'preventive',
                'source_type' => 'schedule',
                'title' => 'Servis Berkala 40.000 km & Spooring Balancing',
                'description' => 'Perawatan rutin sebelum periode sewa akhir pekan.',
                'priority' => 'medium',
                'status' => 'verified',
                'assigned_technician_id' => $teknisiUser?->id,
                'opened_by' => $managerUser?->id,
                'verified_by' => $managerUser?->id,
                'opened_at' => now()->subDays(14),
                'started_at' => now()->subDays(14)->addHour(),
                'completed_at' => now()->subDays(13),
                'verified_at' => now()->subDays(13)->addHours(2),
                'odometer_at_service' => 40000,
                'labor_cost' => 350000,
                'parts_cost' => 525000,
                'total_cost' => 875000,
                'downtime_minutes' => 240,
                'inspection_passed' => true,
                'result_notes' => 'Semua komponen berfungsi normal dan unit dinyatakan layak sewa.',
            ],
        );

        // 3. Pemeriksaan Risiko Demo (1 item menunggu tinjauan manual lengkap dengan 5 faktor)
        $activeRiskRule = RiskRuleSet::where('is_active', true)->first();
        if ($activeRiskRule && ! RiskAssessment::where('reservation_id', $resPending->id)->exists()) {
            $assessment = RiskAssessment::create([
                'customer_id' => $customer->id,
                'reservation_id' => $resPending->id,
                'risk_rule_set_id' => $activeRiskRule->id,
                'assessed_by' => $adminUser?->id,
                'score' => 68,
                'risk_level' => 'HIGH',
                'action' => 'manual_review',
                'status' => 'pending_review',
                'assessed_at' => now()->subHour(),
            ]);

            $demoFactors = [
                ['code' => 'multiple_rental_pattern', 'weight' => 25, 'raw' => ['value' => 80, 'available' => true, 'note' => '3 pemesanan aktif dalam 7 hari'], 'norm' => '80.00', 'weighted' => '20.0000'],
                ['code' => 'identity_inconsistency', 'weight' => 30, 'raw' => ['value' => 70, 'available' => true, 'note' => 'Perlu verifikasi ulang domisili'], 'norm' => '70.00', 'weighted' => '21.0000'],
                ['code' => 'late_return_history', 'weight' => 15, 'raw' => ['value' => 60, 'available' => true, 'note' => '1 riwayat keterlambatan pengembalian'], 'norm' => '60.00', 'weighted' => '9.0000'],
                ['code' => 'damage_history', 'weight' => 15, 'raw' => ['value' => 50, 'available' => true, 'note' => '1 catatan goresan ringan'], 'norm' => '50.00', 'weighted' => '7.5000'],
                ['code' => 'suspicious_payment', 'weight' => 15, 'raw' => ['value' => 70, 'available' => true, 'note' => '2 percobaan pembayaran gagal'], 'norm' => '70.00', 'weighted' => '10.5000'],
            ];
            foreach ($demoFactors as $f) {
                RiskAssessmentFactor::create([
                    'risk_assessment_id' => $assessment->id,
                    'factor_code' => $f['code'],
                    'weight' => $f['weight'],
                    'raw_value_json' => $f['raw'],
                    'normalized_score' => $f['norm'],
                    'weighted_score' => $f['weighted'],
                ]);
            }
        }

        // 3b. Histori operasional nyata untuk Vehicle B Predictive Maintenance (MKS-0004 Xpander -> HIGH 70/100)
        for ($i = 1; $i <= 5; $i++) {
            Reservation::firstOrCreate(
                ['booking_code' => "MVR-HIST-XP-0{$i}"],
                [
                    'customer_id' => $customer->id,
                    'vehicle_id' => $xpander->id,
                    'branch_id' => $mks->id,
                    'return_branch_id' => $mks->id,
                    'created_by' => $customerUser->id,
                    'start_at' => now()->subDays(12 * $i),
                    'end_at' => now()->subDays(12 * $i - 2),
                    'status' => ReservationStatus::Confirmed,
                    'quoted_total' => 700000,
                    'currency' => 'IDR',
                ],
            );
        }

        MaintenanceWorkOrder::firstOrCreate(
            ['work_order_number' => 'WO-HIST-XP-001'],
            [
                'vehicle_id' => $xpander->id,
                'branch_id' => $mks->id,
                'maintenance_type' => 'corrective',
                'source_type' => 'manual',
                'title' => 'Penggantian Kampas Rem & Cek Suspensi Depan',
                'description' => 'Getaran saat pengereman pada kecepatan tinggi.',
                'priority' => 'high',
                'status' => 'verified',
                'assigned_technician_id' => $teknisiUser?->id,
                'opened_by' => $adminUser?->id,
                'verified_by' => $managerUser?->id,
                'opened_at' => now()->subDays(95),
                'started_at' => now()->subDays(95)->addHour(),
                'completed_at' => now()->subDays(94),
                'verified_at' => now()->subDays(94)->addHours(2),
                'odometer_at_service' => 56500,
                'labor_cost' => 450000,
                'parts_cost' => 1250000,
                'total_cost' => 1700000,
                'downtime_minutes' => 360,
                'inspection_passed' => true,
                'result_notes' => 'Kampas rem diganti, suspensi disetel ulang.',
            ],
        );

        MaintenanceWorkOrder::firstOrCreate(
            ['work_order_number' => 'WO-HIST-XP-002'],
            [
                'vehicle_id' => $xpander->id,
                'branch_id' => $mks->id,
                'maintenance_type' => 'corrective',
                'source_type' => 'manual',
                'title' => 'Perbaikan Alternator & Penggantian Aki',
                'description' => 'Tegangan pengisian tidak stabil saat perjalanan jauh.',
                'priority' => 'high',
                'status' => 'verified',
                'assigned_technician_id' => $teknisiUser?->id,
                'opened_by' => $adminUser?->id,
                'verified_by' => $managerUser?->id,
                'opened_at' => now()->subDays(35),
                'started_at' => now()->subDays(35)->addHour(),
                'completed_at' => now()->subDays(34),
                'verified_at' => now()->subDays(34)->addHours(2),
                'odometer_at_service' => 59800,
                'labor_cost' => 350000,
                'parts_cost' => 1150000,
                'total_cost' => 1500000,
                'downtime_minutes' => 300,
                'inspection_passed' => true,
                'result_notes' => 'Aki dan regulator alternator diganti baru.',
            ],
        );

        // 3c. Draft Pricing Rule Set Scenario B (High Demand 1.25x) untuk demo Dynamic Pricing
        PricingRuleSet::firstOrCreate(
            ['code' => 'demo_high_demand', 'version' => 1],
            [
                'formula_key' => 'multiplicative_v1',
                'config_json' => [
                    'demand_multiplier' => '1.2500',
                    'season_multipliers' => [],
                    'risk_multiplier_enabled' => false,
                    'risk_multipliers' => ['LOW' => '1.0000', 'MEDIUM' => '1.0000', 'HIGH' => '1.0000', 'CRITICAL' => '1.0000'],
                ],
                'is_active' => false,
                'approved_at' => null,
            ],
        );

        // 4. Notifikasi In-App Demo (agar badge lonceng aktif saat preview)
        $demoNotifications = [
            [
                'recipient' => $customerUser,
                'key' => 'demo-notif-cust-001',
                'event_code' => 'reservation_confirmed',
                'title' => 'Pemesanan MVR-DEMO-001 Terkonfirmasi',
                'body' => 'Pembayaran Anda telah lunas. Unit Toyota Avanza siap diambil di Cabang Makassar.',
                'related_type' => 'reservation',
                'related_id' => $resConfirmed->id,
            ],
            [
                'recipient' => $adminUser,
                'key' => 'demo-notif-admin-001',
                'event_code' => 'pickup_ready',
                'title' => 'Antrean Serah Terima Siap Diproses',
                'body' => 'Pesanan MVR-DEMO-001 (Toyota Avanza) menunggu proses inspeksi serah terima.',
                'related_type' => 'reservation',
                'related_id' => $resConfirmed->id,
            ],
            [
                'recipient' => $financeUser,
                'key' => 'demo-notif-fin-001',
                'event_code' => 'invoice_issued',
                'title' => 'Tagihan Baru Menunggu Pembayaran',
                'body' => 'Tagihan INV-DEMO-2026-003 senilai Rp 700.000 telah diterbitkan untuk pesanan MVR-DEMO-003.',
                'related_type' => 'invoice',
                'related_id' => $invUnpaid->id,
            ],
            [
                'recipient' => $managerUser,
                'key' => 'demo-notif-mgr-001',
                'event_code' => 'risk_review_required',
                'title' => '1 Transaksi Memerlukan Tinjauan Risiko',
                'body' => 'Pesanan MVR-DEMO-003 memiliki skor risiko 68/100 dan menunggu keputusan tinjauan manual.',
                'related_type' => 'reservation',
                'related_id' => $resPending->id,
            ],
        ];

        foreach ($demoNotifications as $n) {
            if (! $n['recipient']) {
                continue;
            }
            Notification::firstOrCreate(
                ['idempotency_key' => $n['key']],
                [
                    'recipient_user_id' => $n['recipient']->id,
                    'event_code' => $n['event_code'],
                    'title' => $n['title'],
                    'body' => $n['body'],
                    'related_type' => $n['related_type'],
                    'related_id' => $n['related_id'],
                ],
            );
        }

        // 5. Voucher Promo Demo
        $demoVouchers = [
            [
                'code' => 'MOVARA10',
                'name' => 'Diskon 10% Sewa Minimal 2 Hari',
                'discount_type' => 'percent',
                'discount_value' => 10,
                'min_days' => 2,
                'max_discount' => 200000,
                'quota' => 100,
                'valid_from' => now()->subDay(),
                'valid_until' => now()->addMonths(3),
                'is_active' => true,
            ],
            [
                'code' => 'HEMAT50K',
                'name' => 'Potongan Langsung Rp 50.000',
                'discount_type' => 'fixed',
                'discount_value' => 50000,
                'min_days' => 1,
                'max_discount' => null,
                'quota' => 50,
                'valid_from' => now()->subDay(),
                'valid_until' => now()->addMonths(3),
                'is_active' => true,
            ],
        ];

        foreach ($demoVouchers as $v) {
            PromoVoucher::firstOrCreate(['code' => $v['code']], $v);
        }
    }
}
