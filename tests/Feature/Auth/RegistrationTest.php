<?php

namespace Tests\Feature\Auth;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_screen_can_be_rendered()
    {
        $response = $this->get('/register');

        $response->assertStatus(200);
    }

    public function test_new_users_can_register()
    {
        $response = $this->post('/register', [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
            'role' => 'owner', // Harus diabaikan: pendaftar mandiri selalu hanya menjadi customer
        ]);

        $this->assertAuthenticated();
        $response->assertRedirect(route('dashboard', absolute: false));

        $user = \App\Models\User::where('email', 'test@example.com')->firstOrFail();
        $this->assertSame([\App\Modules\Identity\Enums\RoleName::Customer->value], $user->getRoleNames()->values()->all());
        $this->assertDatabaseHas('customers', [
            'user_id' => $user->id,
            'verification_status' => 'unverified',
            'account_status' => 'active',
        ]);
    }
}
