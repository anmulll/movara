<?php

namespace Tests\Feature\Integration;

use App\Models\User;
use App\Modules\Billing\Enums\InvoiceStatus;
use App\Modules\Billing\Enums\PaymentStatus;
use App\Modules\Billing\Models\Invoice;
use App\Modules\Billing\Models\Payment;
use App\Modules\Branches\Models\Branch;
use App\Modules\Fleet\Enums\VehicleStatus;
use App\Modules\Fleet\Services\ChangeVehicleStatus;
use App\Modules\Identity\Enums\DocumentType;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\CustomerDocument;
use App\Modules\Intelligence\Services\BiDashboardService;
use App\Modules\Intelligence\Services\DssAnalyzerService;
use App\Modules\Maintenance\Models\MaintenanceWorkOrder;
use App\Modules\Reservation\Enums\ReservationStatus;
use App\Modules\Reservation\Models\Reservation;
use App\Modules\Risk\Services\RiskEvaluator;
use App\Shared\Media\Models\MediaAttachment;
use Database\Seeders\PricingRiskDraftSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesIntegrationFixtures;
use Tests\TestCase;

class BiAndRiskIntegrationTest extends TestCase
{
    use CreatesIntegrationFixtures;
    use RefreshDatabase;

    private Branch $branch;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolePermissionSeeder::class, PricingRiskDraftSeeder::class]);
        $this->branch = Branch::create(['code' => 'MKS', 'name' => 'Makassar', 'is_active' => true]);
    }

    public function test_bi_and_dss_read_real_operational_tables(): void
    {
        $owner = User::factory()->create();
        $owner->assignRole(RoleName::Owner->value);

        $customer = $this->makeVerifiedCustomer();
        $v1 = $this->makeOperationalVehicle($this->branch, '500000.00');
        $v2 = $this->makeOperationalVehicle($this->branch, '500000.00');
        app(ChangeVehicleStatus::class)->handle($v2, VehicleStatus::Booked, 'Booking aktif', $owner->id);
        app(ChangeVehicleStatus::class)->handle($v2->fresh(), VehicleStatus::Rented, 'Sedang disewa', $owner->id);

        $res1 = Reservation::create([
            'booking_code' => 'MVR-INT-1', 'customer_id' => $customer->id, 'vehicle_id' => $v1->id,
            'branch_id' => $this->branch->id, 'start_at' => now(), 'end_at' => now()->addDay(),
            'status' => ReservationStatus::Confirmed, 'quoted_total' => 500000,
        ]);
        Reservation::create([
            'booking_code' => 'MVR-INT-2', 'customer_id' => $customer->id, 'vehicle_id' => $v2->id,
            'branch_id' => $this->branch->id, 'start_at' => now()->addDays(2), 'end_at' => now()->addDays(3),
            'status' => ReservationStatus::Confirmed, 'quoted_total' => 500000,
        ]);

        Invoice::create([
            'invoice_number' => 'INV-INT-1', 'customer_id' => $customer->id, 'reservation_id' => $res1->id,
            'branch_id' => $this->branch->id, 'total_amount' => 500000, 'currency' => 'IDR',
            'status' => InvoiceStatus::Paid->value, 'issued_at' => now(), 'paid_at' => now(),
        ]);

        MaintenanceWorkOrder::create([
            'work_order_number' => 'WO-INT-1', 'vehicle_id' => $v1->id, 'branch_id' => $this->branch->id,
            'maintenance_type' => 'corrective', 'title' => 'Ganti Ban', 'status' => 'completed',
            'opened_at' => now(), 'total_cost' => 100000, 'downtime_minutes' => 120,
        ]);

        $bi = app(BiDashboardService::class)->build($owner, now()->startOfMonth(), now()->endOfMonth());

        $this->assertTrue($bi['data_available']);
        $this->assertSame(500000.0, $bi['revenue']['total']);
        $this->assertSame(2, $bi['fleet']['total']);
        $this->assertSame(50.0, $bi['fleet']['utilization_rate_pct']);
        $this->assertSame(1, $bi['customer']['repeat']);
        $this->assertSame(1, $bi['maintenance']['count']);
        $this->assertSame(20.0, $bi['maintenance']['cost_ratio_pct']);
        $this->assertSame(2.0, $bi['maintenance']['downtime_hours']);

        $dss = app(DssAnalyzerService::class)->run($owner, 'branch_performance', now()->startOfMonth(), now()->endOfMonth());
        $this->assertTrue($dss->result_json['sufficient_data']);
    }

    public function test_risk_signals_reflect_real_customer_document_and_failed_payment(): void
    {
        $customer = $this->makeVerifiedCustomer();
        $v = $this->makeOperationalVehicle($this->branch);

        $media = MediaAttachment::create([
            'storage_disk' => 'local',
            'storage_path' => 'test/ktp.jpg',
            'mime_type' => 'image/jpeg',
            'size_bytes' => 1024,
        ]);

        CustomerDocument::create([
            'customer_id' => $customer->id,
            'media_attachment_id' => $media->id,
            'document_type' => DocumentType::IdentityCard->value,
            'verification_status' => VerificationStatus::Rejected->value,
        ]);

        $res = Reservation::create([
            'booking_code' => 'MVR-RSK-1', 'customer_id' => $customer->id, 'vehicle_id' => $v->id,
            'branch_id' => $this->branch->id, 'start_at' => now(), 'end_at' => now()->addDay(),
            'status' => ReservationStatus::PendingPayment,
        ]);

        $inv = Invoice::create([
            'invoice_number' => 'INV-RSK-1', 'customer_id' => $customer->id, 'reservation_id' => $res->id,
            'branch_id' => $this->branch->id, 'total_amount' => 500000, 'currency' => 'IDR',
            'status' => InvoiceStatus::Unpaid->value, 'issued_at' => now(),
        ]);

        Payment::create([
            'invoice_id' => $inv->id, 'merchant_order_id' => 'ORD-FAIL-1',
            'amount' => 500000, 'currency' => 'IDR', 'status' => PaymentStatus::Failed->value,
        ]);
        Payment::create([
            'invoice_id' => $inv->id, 'merchant_order_id' => 'ORD-FAIL-2',
            'amount' => 500000, 'currency' => 'IDR', 'status' => PaymentStatus::Failed->value,
        ]);

        $assessment = app(RiskEvaluator::class)->assess($customer->id);

        // multi_rental = 25*25%(6.25) + identity = 80*30%(24) + suspicious_payment = 70*15%(10.5) => 40.75 -> 41 (MEDIUM)
        $this->assertSame(41, $assessment->score);
        $this->assertSame('MEDIUM', $assessment->risk_level);

        $factors = $assessment->factors->keyBy('factor_code');
        $this->assertTrue($factors['identity_inconsistency']->raw_value_json['available']);
        $this->assertTrue($factors['suspicious_payment']->raw_value_json['available']);
        $this->assertTrue($factors['late_return_history']->raw_value_json['available']);
        $this->assertTrue($factors['damage_history']->raw_value_json['available']);
    }

    public function test_risk_signals_score_late_returns_and_damage_reports(): void
    {
        $customer = $this->makeVerifiedCustomer();
        $v = $this->makeOperationalVehicle($this->branch);

        $res = Reservation::create([
            'booking_code' => 'MVR-LATE-1', 'customer_id' => $customer->id, 'vehicle_id' => $v->id,
            'branch_id' => $this->branch->id, 'start_at' => now()->subDays(5), 'end_at' => now()->subDays(3),
            'status' => ReservationStatus::Confirmed,
        ]);

        $rental = \App\Modules\Rental\Models\RentalTransaction::create([
            'rental_code' => 'RNT-LATE-1',
            'reservation_id' => $res->id,
            'vehicle_id' => $v->id,
            'customer_id' => $customer->id,
            'branch_id' => $this->branch->id,
            'status' => \App\Modules\Rental\Enums\RentalStatus::Completed,
            'scheduled_start_at' => now()->subDays(5),
            'scheduled_end_at' => now()->subDays(3),
            'picked_up_at' => now()->subDays(5),
            'start_odometer_km' => 1000,
            'returned_at' => now()->subDay(), // terlambat 2 hari
            'end_odometer_km' => 1200,
            'completed_at' => now()->subDay(),
        ]);

        \App\Modules\Rental\Models\RentalDamageReport::create([
            'rental_transaction_id' => $rental->id,
            'vehicle_id' => $v->id,
            'severity' => \App\Modules\Rental\Enums\DamageSeverity::Major->value,
            'part' => 'bumper depan',
            'description' => 'Penyok berat',
            'reported_at' => now()->subDay(),
        ]);

        $assessment = app(RiskEvaluator::class)->assess($customer->id);
        $factors = $assessment->factors->keyBy('factor_code');

        $this->assertEquals(45, $factors['late_return_history']->normalized_score);
        $this->assertEquals(100, $factors['damage_history']->normalized_score);
    }
}
