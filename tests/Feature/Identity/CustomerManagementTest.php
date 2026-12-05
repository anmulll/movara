<?php

namespace Tests\Feature\Identity;

use App\Models\User;
use App\Modules\Identity\Enums\AccountStatus;
use App\Modules\Identity\Enums\DocumentType;
use App\Modules\Identity\Enums\MembershipStatus;
use App\Modules\Identity\Enums\RoleName;
use App\Modules\Identity\Enums\VerificationStatus;
use App\Modules\Identity\Models\Customer;
use App\Modules\Identity\Models\CustomerDocument;
use App\Modules\Identity\Services\CustomerEligibilityService;
use Database\Seeders\MembershipLevelSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CustomerManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed([RolePermissionSeeder::class, MembershipLevelSeeder::class]);
        Storage::fake('local');
    }

    private function userWithRole(RoleName $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role->value);

        return $user;
    }

    public function test_customer_can_view_and_update_own_profile_with_encrypted_identity(): void
    {
        $customerUser = $this->userWithRole(RoleName::Customer);

        $this->actingAs($customerUser)->get('/customer/profile')->assertOk();

        $this->actingAs($customerUser)
            ->patch('/customer/profile', [
                'name' => 'Caca Updated',
                'phone' => '081234567890',
                'address' => 'Jl. Perintis Kemerdekaan KM 10',
                'identity_number' => '7371012345670001',
                'sim_number' => '987654321098',
            ])
            ->assertRedirect();

        $customer = Customer::where('user_id', $customerUser->id)->firstOrFail();
        $this->assertSame('Jl. Perintis Kemerdekaan KM 10', $customer->address);
        $this->assertNotNull($customer->identity_number_ciphertext);
        $this->assertNotSame('7371012345670001', $customer->identity_number_ciphertext);
        $this->assertSame('************0001', $customer->maskedIdentityNumber());
        $this->assertSame('********1098', $customer->maskedSimNumber());

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'customer.profile.update',
            'module' => 'identity',
            'record_id' => $customer->id,
        ]);
    }

    public function test_duplicate_identity_number_is_rejected(): void
    {
        $user1 = $this->userWithRole(RoleName::Customer);
        $user2 = $this->userWithRole(RoleName::Customer);

        $this->actingAs($user1)->patch('/customer/profile', [
            'name' => 'User Satu',
            'identity_number' => '7371012345670099',
        ])->assertRedirect();

        $this->actingAs($user2)->patch('/customer/profile', [
            'name' => 'User Dua',
            'identity_number' => '7371012345670099',
        ])->assertSessionHasErrors('identity_number');
    }

    public function test_document_upload_validates_file_type_and_enforces_private_access(): void
    {
        $owner = $this->userWithRole(RoleName::Customer);
        $otherCustomer = $this->userWithRole(RoleName::Customer);
        $admin = $this->userWithRole(RoleName::AdminRental);

        $this->actingAs($owner)
            ->post('/customer/documents', [
                'document_type' => DocumentType::IdentityCard->value,
                'file' => UploadedFile::fake()->create('malware.txt', 100, 'text/plain'),
            ])
            ->assertSessionHasErrors('file');

        $this->actingAs($owner)
            ->post('/customer/documents', [
                'document_type' => DocumentType::IdentityCard->value,
                'file' => UploadedFile::fake()->image('ktp.jpg', 800, 600),
            ])
            ->assertRedirect();

        $doc = CustomerDocument::firstOrFail();

        $this->actingAs($otherCustomer)
            ->get("/customer/documents/{$doc->id}/download")
            ->assertForbidden();

        $this->actingAs($owner)
            ->get("/customer/documents/{$doc->id}/download")
            ->assertOk();

        $this->actingAs($admin)
            ->get("/customer/documents/{$doc->id}/download")
            ->assertOk();
    }

    public function test_admin_verification_updates_customer_status_and_eligibility(): void
    {
        $customerUser = $this->userWithRole(RoleName::Customer);
        $admin = $this->userWithRole(RoleName::AdminRental);
        $eligibility = app(CustomerEligibilityService::class);

        $this->actingAs($customerUser)->post('/customer/documents', [
            'document_type' => DocumentType::IdentityCard->value,
            'file' => UploadedFile::fake()->image('ktp.png'),
        ]);
        $this->actingAs($customerUser)->post('/customer/documents', [
            'document_type' => DocumentType::DriverLicense->value,
            'file' => UploadedFile::fake()->image('sim.png'),
        ]);

        $customer = Customer::where('user_id', $customerUser->id)->firstOrFail();
        $docs = $customer->documents()->orderBy('id')->get();

        // Non-admin cannot verify
        $this->actingAs($customerUser)
            ->post("/admin/customer-documents/{$docs[0]->id}/verify", ['decision' => 'verified'])
            ->assertForbidden();

        // Verify KTP only -> still pending
        $this->actingAs($admin)
            ->post("/admin/customer-documents/{$docs[0]->id}/verify", ['decision' => 'verified'])
            ->assertRedirect();

        $customer->refresh();
        $this->assertSame(VerificationStatus::Pending, $customer->verification_status);
        $this->assertFalse($eligibility->isEligible($customer->id));

        // Verify SIM -> now verified & eligible
        $this->actingAs($admin)
            ->post("/admin/customer-documents/{$docs[1]->id}/verify", ['decision' => 'verified'])
            ->assertRedirect();

        $customer->refresh();
        $this->assertSame(VerificationStatus::Verified, $customer->verification_status);
        $this->assertTrue($eligibility->isEligible($customer->id));

        // Suspend customer -> ineligible
        $this->actingAs($admin)
            ->post("/admin/customers/{$customer->id}/status", [
                'account_status' => AccountStatus::Suspended->value,
                'reason' => 'Pelanggaran kebijakan',
            ])
            ->assertRedirect();

        $this->assertFalse($eligibility->isEligible($customer->id));
    }

    public function test_membership_assignment_preserves_history(): void
    {
        $customerUser = $this->userWithRole(RoleName::Customer);
        $admin = $this->userWithRole(RoleName::AdminRental);

        $this->actingAs($customerUser)->get('/customer/profile')->assertOk();
        $customer = Customer::where('user_id', $customerUser->id)->firstOrFail();

        $silver = \App\Modules\Identity\Models\MembershipLevel::where('code', 'SILVER')->firstOrFail();
        $gold = \App\Modules\Identity\Models\MembershipLevel::where('code', 'GOLD')->firstOrFail();

        $this->actingAs($admin)
            ->post("/admin/customers/{$customer->id}/membership", ['membership_level_id' => $silver->id])
            ->assertRedirect();

        $this->actingAs($admin)
            ->post("/admin/customers/{$customer->id}/membership", ['membership_level_id' => $gold->id])
            ->assertRedirect();

        $this->assertDatabaseHas('customer_memberships', [
            'customer_id' => $customer->id,
            'membership_level_id' => $silver->id,
            'status' => MembershipStatus::Superseded->value,
        ]);

        $this->assertDatabaseHas('customer_memberships', [
            'customer_id' => $customer->id,
            'membership_level_id' => $gold->id,
            'status' => MembershipStatus::Active->value,
        ]);
    }

    public function test_customer_can_submit_review_and_duplicate_rental_review_is_blocked(): void
    {
        $customerUser = $this->userWithRole(RoleName::Customer);
        $this->actingAs($customerUser)->get('/customer/profile')->assertOk();

        $this->actingAs($customerUser)
            ->post('/customer/reviews', [
                'rating' => 5,
                'review_text' => 'Mobil bersih dan proses cepat.',
                'rental_id' => 101,
            ])
            ->assertRedirect();

        $this->actingAs($customerUser)
            ->post('/customer/reviews', [
                'rating' => 4,
                'review_text' => 'Duplikat',
                'rental_id' => 101,
            ])
            ->assertSessionHasErrors('rental_id');
    }
}
