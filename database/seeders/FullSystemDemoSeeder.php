<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Audit\Models\AuditLog;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\InvoiceItem;
use App\Modules\Billing\Models\Payment;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Models\Vehicle;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerMembership;
use App\Modules\Identity\Models\MembershipLevel;
use App\Modules\Maintenance\Models\MaintenancePrediction;
use App\Modules\Maintenance\Models\MaintenanceSchedule;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Maintenance\Models\SparePart;
use App\Modules\Monitoring\Models\Geofence;
use App\Modules\Monitoring\Models\GeofenceEvent;
use App\Modules\Monitoring\Models\GpsDevice;
use App\Modules\Monitoring\Models\VehicleLocation;
use App\Modules\Notification\Models\Notification;
use App\Modules\Pricing\Models\PricingRuleSet;
use App\Modules\Pricing\Models\ReservationPriceComponent;
use App\Modules\Rental\Models\RentalTransaction;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Risk\Models\RiskAssessment;
use App\Modules\Risk\Models\RiskAssessmentFactor;
use App\Modules\Risk\Models\RiskRuleSet;
use Illuminate\Database\Seeder;

/**
 * Data seed lengkap untuk seluruh modul MOVARA (lokal/staging).
 * Aman dijalankan berulang (idempotent).
 */
class FullSystemDemoSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            return;
        }

        $this->call([
            DemoSeeder::class,
            RentalDemoSeeder::class,
        ]);

        $mks = Branch::where('code', 'MKS')->first();
        $gwa = Branch::where('code', 'GWA')->first();
        $admin = User::where('email', 'admin@movara.test')->first();
        $manager = User::where('email', 'manager@movara.test')->first();
        $finance = User::where('email', 'finance@movara.test')->first();
        $teknisi = User::where('email', 'teknisi@movara.test')->first();
        $primaryCustomer = Customer::query()->whereHas('user', fn ($q) => $q->where('email', 'customer@movara.test'))->first();

        if (! $mks || ! $gwa || ! $admin || ! $primaryCustomer) {
            $this->command?->warn('Data dasar belum lengkap. Jalankan DemoSeeder terlebih dahulu.');

            return;
        }

        // 1. Tambahan Customer & Membership
        $budiUser = User::firstOrCreate(['email' => 'budi@movara.test'], [
            'name' => 'Budi Santoso',
            'password' => 'password',
            'email_verified_at' => now(),
            'status' => 'active',
        ]);
        $budiUser->syncRoles([RoleName::Customer->value]);
        $budiCustomer = Customer::firstOrCreate(['user_id' => $budiUser->id], [
            'address' => 'Jl. Pettarani No. 45, Makassar',
            'verification_status' => VerificationStatus::Verified,
            'account_status' => AccountStatus::Active,
        ]);

        $sariUser = User::firstOrCreate(['email' => 'sari@movara.test'], [
            'name' => 'Sari Dewi',
            'password' => 'password',
            'email_verified_at' => now(),
            'status' => 'active',
        ]);
        $sariUser->syncRoles([RoleName::Customer->value]);
        Customer::firstOrCreate(['user_id' => $sariUser->id], [
            'address' => 'Jl. Sultan Alauddin, Gowa',
            'verification_status' => VerificationStatus::Pending,
            'account_status' => AccountStatus::Active,
        ]);

        $silverLevel = MembershipLevel::where('code', 'SILVER')->first() ?? MembershipLevel::query()->first();
        if ($silverLevel) {
            CustomerMembership::firstOrCreate(
                ['customer_id' => $primaryCustomer->id],
                [
                    'membership_level_id' => $silverLevel->id,
                    'valid_from' => now()->subDays(14),
                    'valid_until' => now()->addYear(),
                    'status' => 'active',
                    'assigned_by' => $admin->id,
                    'notes' => 'Membership demo',
                ],
            );
        }

        // 2. Reservasi Tambahan + Komponen Pricing + Riwayat Rental Selesai
        $mks1 = Vehicle::where('vehicle_code', 'MKS-0001')->first();
        $mks2 = Vehicle::where('vehicle_code', 'MKS-0002')->first();
        $mks3 = Vehicle::where('vehicle_code', 'MKS-0003')->first();
        $mks4 = Vehicle::where('vehicle_code', 'MKS-0004')->first();
        $gwa1 = Vehicle::where('vehicle_code', 'GWA-0001')->first();

        $pendingRes = $gwa1 ? Reservation::firstOrCreate(['booking_code' => 'DEMO-PENDING'], [
            'customer_id' => $primaryCustomer->id,
            'vehicle_id' => $gwa1->id,
            'branch_id' => $gwa->id,
            'start_at' => now()->addDays(2),
            'end_at' => now()->addDays(5),
            'status' => ReservationStatus::PendingPayment,
        ]) : null;

        $holdRes = $mks4 ? Reservation::firstOrCreate(['booking_code' => 'DEMO-HOLD'], [
            'customer_id' => $budiCustomer->id,
            'vehicle_id' => $mks4->id,
            'branch_id' => $mks->id,
            'start_at' => now()->addDays(4),
            'end_at' => now()->addDays(6),
            'status' => ReservationStatus::OnHold,
        ]) : null;

        $doneRes = $mks1 ? Reservation::firstOrCreate(['booking_code' => 'DEMO-DONE'], [
            'customer_id' => $budiCustomer->id,
            'vehicle_id' => $mks1->id,
            'branch_id' => $mks->id,
            'start_at' => now()->subDays(12),
            'end_at' => now()->subDays(9),
            'status' => ReservationStatus::Confirmed,
        ]) : null;

        if ($doneRes && $mks1 && ! RentalTransaction::where('reservation_id', $doneRes->id)->exists()) {
            RentalTransaction::create([
                'rental_code' => 'RNT-DEMO-DONE',
                'reservation_id' => $doneRes->id,
                'customer_id' => $budiCustomer->id,
                'vehicle_id' => $mks1->id,
                'branch_id' => $mks->id,
                'return_branch_id' => $mks->id,
                'status' => 'completed',
                'scheduled_start_at' => $doneRes->start_at,
                'scheduled_end_at' => $doneRes->end_at,
                'picked_up_at' => now()->subDays(12),
                'returned_at' => now()->subDays(9),
                'completed_at' => now()->subDays(9),
                'start_odometer_km' => 14500,
                'end_odometer_km' => 14980,
                'picked_up_by' => $admin->id,
                'returned_by' => $admin->id,
                'completed_by' => $admin->id,
                'notes' => 'Rental selesai untuk histori BI & DSS',
            ]);
        }

        $pricingRule = PricingRuleSet::where('is_active', true)->first();
        if ($pricingRule && $pendingRes && ! ReservationPriceComponent::where('reservation_id', $pendingRes->id)->exists()) {
            ReservationPriceComponent::create([
                'reservation_id' => $pendingRes->id,
                'pricing_rule_set_id' => $pricingRule->id,
                'component_code' => 'base_rental',
                'base_amount' => 350000,
                'multiplier' => 1.0,
                'quantity' => 3,
                'amount' => 1050000,
                'metadata_json' => ['days' => 3, 'base_rate' => 350000, 'note' => 'Harga standar 3 hari'],
            ]);
        }

        // 3. Billing: Invoice & Payment
        $activeRes = Reservation::where('booking_code', 'DEMO-ACTIVE')->first();
        if ($activeRes) {
            $paidInvoice = Invoice::firstOrCreate(['invoice_number' => 'INV-DEMO-001'], [
                'customer_id' => $activeRes->customer_id,
                'reservation_id' => $activeRes->id,
                'branch_id' => $activeRes->branch_id,
                'subtotal' => 1050000,
                'discount_total' => 0,
                'additional_charges' => 0,
                'total_amount' => 1050000,
                'currency' => 'IDR',
                'status' => InvoiceStatus::Paid,
                'issued_at' => now()->subDays(2),
                'due_at' => now()->subDay(),
                'paid_at' => now()->subDays(2)->addHour(),
                'created_by' => $finance?->id ?? $admin->id,
            ]);

            if (! InvoiceItem::where('invoice_id', $paidInvoice->id)->exists()) {
                InvoiceItem::create([
                    'invoice_id' => $paidInvoice->id,
                    'source_type' => 'reservation',
                    'source_id' => $activeRes->id,
                    'description' => 'Sewa Toyota Avanza (3 hari)',
                    'quantity' => 3,
                    'unit_amount' => 350000,
                    'line_total' => 1050000,
                ]);
            }

            Payment::firstOrCreate(['merchant_order_id' => 'ORD-DEMO-001'], [
                'invoice_id' => $paidInvoice->id,
                'provider_code' => 'doku_checkout',
                'provider_reference' => 'DOKU-REF-DEMO-001',
                'amount' => 1050000,
                'currency' => 'IDR',
                'status' => PaymentStatus::Paid,
                'verified_at' => now()->subDays(2)->addHour(),
                'created_by' => $finance?->id ?? $admin->id,
            ]);
        }

        if ($pendingRes) {
            $unpaidInvoice = Invoice::firstOrCreate(['invoice_number' => 'INV-DEMO-002'], [
                'customer_id' => $pendingRes->customer_id,
                'reservation_id' => $pendingRes->id,
                'branch_id' => $pendingRes->branch_id,
                'subtotal' => 1050000,
                'discount_total' => 0,
                'additional_charges' => 0,
                'total_amount' => 1050000,
                'currency' => 'IDR',
                'status' => InvoiceStatus::Unpaid,
                'issued_at' => now()->subHours(3),
                'due_at' => now()->addHours(21),
                'created_by' => $finance?->id ?? $admin->id,
            ]);

            if (! InvoiceItem::where('invoice_id', $unpaidInvoice->id)->exists()) {
                InvoiceItem::create([
                    'invoice_id' => $unpaidInvoice->id,
                    'source_type' => 'reservation',
                    'source_id' => $pendingRes->id,
                    'description' => 'Sewa Daihatsu Xenia (3 hari)',
                    'quantity' => 3,
                    'unit_amount' => 350000,
                    'line_total' => 1050000,
                ]);
            }

            Payment::firstOrCreate(['merchant_order_id' => 'ORD-DEMO-002'], [
                'invoice_id' => $unpaidInvoice->id,
                'provider_code' => 'doku_checkout',
                'amount' => 1050000,
                'currency' => 'IDR',
                'status' => PaymentStatus::Pending,
                'expires_at' => now()->addHours(21),
                'created_by' => $primaryCustomer->user_id,
            ]);
        }

        // 4. Risk & Fraud Assessments
        $riskRule = RiskRuleSet::where('is_active', true)->first();
        $pickupRes = Reservation::where('booking_code', 'DEMO-PICKUP')->first();
        if ($riskRule && $pickupRes && ! RiskAssessment::where('reservation_id', $pickupRes->id)->exists()) {
            RiskAssessment::create([
                'customer_id' => $pickupRes->customer_id,
                'reservation_id' => $pickupRes->id,
                'risk_rule_set_id' => $riskRule->id,
                'assessed_by' => $admin->id,
                'score' => 15,
                'risk_level' => 'LOW',
                'action' => 'proceed',
                'status' => 'approved',
                'assessed_at' => now()->subHours(4),
            ]);
        }

        if ($riskRule && $holdRes && ! RiskAssessment::where('reservation_id', $holdRes->id)->exists()) {
            $highAssessment = RiskAssessment::create([
                'customer_id' => $holdRes->customer_id,
                'reservation_id' => $holdRes->id,
                'risk_rule_set_id' => $riskRule->id,
                'assessed_by' => $admin->id,
                'score' => 72,
                'risk_level' => 'HIGH',
                'action' => 'manual_review',
                'status' => 'pending_review',
                'assessed_at' => now()->subHour(),
            ]);

            RiskAssessmentFactor::create([
                'risk_assessment_id' => $highAssessment->id,
                'factor_code' => 'multiple_rental_pattern',
                'weight' => 25,
                'raw_value_json' => ['recent_count' => 3],
                'normalized_score' => 80,
                'weighted_score' => 20,
            ]);
            RiskAssessmentFactor::create([
                'risk_assessment_id' => $highAssessment->id,
                'factor_code' => 'identity_inconsistency',
                'weight' => 30,
                'raw_value_json' => ['note' => 'Perlu verifikasi ulang alamat KTP dengan domisili'],
                'normalized_score' => 90,
                'weighted_score' => 27,
            ]);
        }

        // 5. Maintenance, Spare Parts & Predictive Maintenance
        SparePart::firstOrCreate(['part_code' => 'SP-OIL-01'], ['name' => 'Oli Mesin Sintetik 5W-30 (Liter)', 'unit' => 'liter', 'default_unit_cost' => 115000]);
        SparePart::firstOrCreate(['part_code' => 'SP-BRK-01'], ['name' => 'Kampas Rem Depan Set', 'unit' => 'set', 'default_unit_cost' => 450000]);
        SparePart::firstOrCreate(['part_code' => 'SP-FLT-01'], ['name' => 'Filter Udara Kabin', 'unit' => 'pcs', 'default_unit_cost' => 125000]);

        if ($mks2) {
            MaintenanceSchedule::firstOrCreate(
                ['vehicle_id' => $mks2->id, 'maintenance_type' => 'Servis Berkala 40.000 km'],
                [
                    'branch_id' => $mks2->branch_id,
                    'interval_days' => 180,
                    'interval_km' => 10000,
                    'last_service_at' => now()->subMonths(5),
                    'last_service_odometer_km' => 31000,
                    'due_date' => now()->addDays(7),
                    'due_odometer_km' => 41000,
                    'last_known_odometer_km' => $mks2->odometer_km,
                    'status' => 'scheduled',
                    'notes' => 'Ganti oli, filter oli, dan cek sistem pengereman',
                    'created_by' => $admin->id,
                ],
            );
        }

        if ($mks3) {
            MaintenanceWorkOrder::firstOrCreate(['work_order_number' => 'WO-DEMO-001'], [
                'vehicle_id' => $mks3->id,
                'branch_id' => $mks3->branch_id,
                'maintenance_type' => 'corrective',
                'source_type' => 'manual',
                'title' => 'Perbaikan AC & Tune Up Honda Brio',
                'description' => 'Kompresor AC kurang dingin dan servis berkala.',
                'priority' => 'high',
                'status' => 'in_progress',
                'assigned_technician_id' => $teknisi?->id,
                'opened_by' => $admin->id,
                'opened_at' => now()->subDay(),
                'started_at' => now()->subHours(6),
                'odometer_at_service' => $mks3->odometer_km,
                'labor_cost' => 250000,
                'parts_cost' => 125000,
                'total_cost' => 375000,
            ]);
        }

        if ($mks1) {
            MaintenanceWorkOrder::firstOrCreate(['work_order_number' => 'WO-DEMO-002'], [
                'vehicle_id' => $mks1->id,
                'branch_id' => $mks1->branch_id,
                'maintenance_type' => 'preventive',
                'source_type' => 'schedule',
                'title' => 'Servis Rutin 15.000 km Toyota Avanza',
                'priority' => 'medium',
                'status' => 'verified',
                'assigned_technician_id' => $teknisi?->id,
                'opened_by' => $admin->id,
                'verified_by' => $manager?->id ?? $admin->id,
                'opened_at' => now()->subDays(15),
                'started_at' => now()->subDays(15)->addHour(),
                'completed_at' => now()->subDays(15)->addHours(4),
                'verified_at' => now()->subDays(14),
                'odometer_at_service' => 14450,
                'labor_cost' => 200000,
                'parts_cost' => 460000,
                'total_cost' => 660000,
                'downtime_minutes' => 180,
                'inspection_passed' => true,
                'result_notes' => 'Unit laik jalan.',
            ]);
        }

        if ($mks4) {
            MaintenancePrediction::updateOrCreate(
                ['vehicle_id' => $mks4->id, 'status' => 'pending'],
                [
                    'branch_id' => $mks4->branch_id,
                    'model_version' => 'rule_baseline_v1',
                    'predicted_risk' => 'HIGH',
                    'risk_score' => 78,
                    'recommended_action' => 'Jadwalkan inspeksi kaki-kaki dan penggantian kampas rem dalam 7 hari.',
                    'recommended_due_date' => now()->addDays(7)->toDateString(),
                    'input_snapshot_json' => [
                        'odometer_km' => 61000,
                        'vehicle_age_years' => 5,
                        'recent_bookings_90d' => 12,
                        'work_orders_180d' => 3,
                        'corrective_orders_180d' => 2,
                        'total_cost_180d' => 1850000,
                        'downtime_minutes_180d' => 420,
                        'triggered_factors' => [
                            ['code' => 'high_odometer', 'label' => 'Odometer Tinggi (>50.000 km)', 'points' => 30, 'value' => 61000],
                            ['code' => 'minor_damage', 'label' => 'Kondisi Kerusakan Ringan', 'points' => 25, 'value' => 'minor_damage'],
                            ['code' => 'corrective_history', 'label' => 'Riwayat Perbaikan Corrective', 'points' => 23, 'value' => 2],
                        ],
                    ],
                    'generated_by' => $admin->id,
                    'generated_at' => now()->subHours(2),
                ],
            );
        }

        if ($mks2) {
            MaintenancePrediction::updateOrCreate(
                ['vehicle_id' => $mks2->id, 'status' => 'pending'],
                [
                    'branch_id' => $mks2->branch_id,
                    'model_version' => 'rule_baseline_v1',
                    'predicted_risk' => 'MEDIUM',
                    'risk_score' => 52,
                    'recommended_action' => 'Persiapkan servis berkala 40.000 km.',
                    'recommended_due_date' => now()->addDays(14)->toDateString(),
                    'input_snapshot_json' => [
                        'odometer_km' => 40150,
                        'vehicle_age_years' => 4,
                        'recent_bookings_90d' => 9,
                        'work_orders_180d' => 1,
                        'corrective_orders_180d' => 0,
                        'total_cost_180d' => 660000,
                        'downtime_minutes_180d' => 180,
                        'triggered_factors' => [
                            ['code' => 'service_milestone', 'label' => 'Mendekati Interval Servis 40.000 km', 'points' => 32, 'value' => 40150],
                            ['code' => 'usage_frequency', 'label' => 'Frekuensi Penggunaan Tinggi', 'points' => 20, 'value' => 9],
                        ],
                    ],
                    'generated_by' => $admin->id,
                    'generated_at' => now()->subHours(2),
                ],
            );
        }

        // 6. GPS Monitoring: Devices, Geofence, Locations & Events
        $geofenceMks = Geofence::firstOrCreate(
            ['branch_id' => $mks->id, 'name' => 'Area Operasional Makassar'],
            [
                'description' => 'Batas area operasional resmi Cabang Makassar',
                'geometry_geojson' => [
                    'type' => 'Polygon',
                    'coordinates' => [[[119.38, -5.20], [119.50, -5.20], [119.50, -5.08], [119.38, -5.08], [119.38, -5.20]]],
                ],
                'is_active' => true,
                'created_by' => $admin->id,
            ],
        );

        foreach ([[$mks1, 'GPS-MKS-0001', -5.147665, 119.432731, 42.5], [$mks2, 'GPS-MKS-0002', -5.135120, 119.423800, 0.0], [$gwa1, 'GPS-GWA-0001', -5.211000, 119.455000, 55.0]] as [$veh, $uid, $lat, $lng, $speed]) {
            if (! $veh) {
                continue;
            }
            $device = GpsDevice::firstOrCreate(
                ['provider_code' => 'movara_sim', 'device_uid' => $uid],
                [
                    'vehicle_id' => $veh->id,
                    'branch_id' => $veh->branch_id,
                    'status' => 'active',
                    'is_simulated' => true,
                    'last_seen_at' => now()->subMinutes(5),
                ],
            );

            $hash = hash('sha256', $uid.'_demo_seed');
            $loc = VehicleLocation::firstOrCreate(
                ['gps_device_id' => $device->id, 'payload_hash' => $hash],
                [
                    'vehicle_id' => $veh->id,
                    'branch_id' => $veh->branch_id,
                    'latitude' => $lat,
                    'longitude' => $lng,
                    'speed' => $speed,
                    'heading' => 90,
                    'source_timestamp' => now()->subMinutes(5),
                    'received_at' => now()->subMinutes(5),
                    'is_simulated' => true,
                ],
            );

            if ($veh->vehicle_code === 'GWA-0001' && ! GeofenceEvent::where('vehicle_id', $veh->id)->exists()) {
                GeofenceEvent::create([
                    'vehicle_id' => $veh->id,
                    'branch_id' => $veh->branch_id,
                    'geofence_id' => $geofenceMks->id,
                    'vehicle_location_id' => $loc->id,
                    'event_type' => 'exited',
                    'latitude' => $lat,
                    'longitude' => $lng,
                    'detected_at' => now()->subMinutes(5),
                    'is_simulated' => true,
                ]);
            }
        }

        // 7. Notifications & Audit Logs
        foreach ([$admin, $manager, $teknisi, $primaryCustomer->user] as $recipient) {
            if (! $recipient) {
                continue;
            }
            Notification::firstOrCreate(
                ['idempotency_key' => 'demo_welcome_'.$recipient->id],
                [
                    'recipient_user_id' => $recipient->id,
                    'event_code' => 'system.demo_ready',
                    'title' => 'Data Demo MOVARA Siap Digunakan',
                    'body' => 'Seluruh modul demo telah diisi untuk pengujian fitur sesuai hak akses role Anda.',
                ],
            );
        }

        if (! AuditLog::where('action', 'demo.seeded')->exists()) {
            AuditLog::create([
                'user_id' => $admin->id,
                'branch_id' => $mks->id,
                'module' => 'system',
                'action' => 'demo.seeded',
                'new_values' => ['note' => 'Data seed demo lengkap seluruh modul berhasil dibuat.'],
                'created_at' => now(),
            ]);
        }
    }
}
