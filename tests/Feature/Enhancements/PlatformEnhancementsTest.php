<?php

namespace Tests\Feature\Enhancements;

use App\Models\User;
use App\Modules\Pricing\Models\PromoVoucher;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlatformEnhancementsTest extends TestCase
{
    use RefreshDatabase;

    public function test_promo_voucher_validation_and_management(): void
    {
        $this->seed(DemoSeeder::class);
        $owner = User::where('email', 'owner@movara.test')->firstOrFail();
        $customer = User::where('email', 'customer@movara.test')->firstOrFail();

        $this->actingAs($owner)
            ->post('/pricing/vouchers', [
                'code' => 'TEST10',
                'name' => 'Diskon Uji 10%',
                'discount_type' => 'percent',
                'discount_value' => 10,
                'min_days' => 2,
                'quota' => 10,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('promo_vouchers', ['code' => 'TEST10', 'is_active' => true]);

        $this->actingAs($customer)
            ->postJson('/catalog/promo/validate', [
                'code' => 'TEST10',
                'days' => 3,
                'base_total' => 1000000,
            ])
            ->assertOk()
            ->assertJson([
                'valid' => true,
                'code' => 'TEST10',
                'discount_amount' => 100000,
            ]);

        $this->actingAs($customer)
            ->postJson('/catalog/promo/validate', [
                'code' => 'TEST10',
                'days' => 1,
                'base_total' => 350000,
            ])
            ->assertStatus(422)
            ->assertJson(['valid' => false]);

        $voucher = PromoVoucher::where('code', 'TEST10')->firstOrFail();
        $this->actingAs($owner)->post("/pricing/vouchers/{$voucher->id}/toggle")->assertRedirect();
        $this->assertFalse($voucher->fresh()->is_active);
    }

    public function test_fleet_timeline_and_csv_exports_and_reminders(): void
    {
        $this->seed(DemoSeeder::class);
        $admin = User::where('email', 'admin@movara.test')->firstOrFail();
        $owner = User::where('email', 'owner@movara.test')->firstOrFail();
        $sysadmin = User::where('email', 'sysadmin@movara.test')->firstOrFail();

        $this->actingAs($admin)->get('/fleet/timeline')->assertOk();
        $this->actingAs($owner)->get('/billing/invoices/export')->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $this->actingAs($owner)->get('/bi/export')->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');
        $this->actingAs($owner)->get('/audit-logs/export')->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');

        $this->artisan('movara:send-reminders')->assertSuccessful();
    }
}
