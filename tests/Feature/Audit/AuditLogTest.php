<?php

namespace Tests\Feature\Audit;

use App\Models\User;
use App\Modules\Audit\Models\AuditLog;
use App\Modules\Audit\Services\AuditLogger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuditLogTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_and_logout_are_audited(): void
    {
        $user = User::factory()->create();

        $this->post('/login', ['email' => $user->email, 'password' => 'password']);
        $this->post('/logout');

        $this->assertDatabaseHas('audit_logs', ['action' => 'auth.login', 'module' => 'auth', 'user_id' => $user->id, 'record_id' => $user->id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'auth.logout', 'module' => 'auth', 'user_id' => $user->id]);
    }

    public function test_failed_login_does_not_create_login_audit(): void
    {
        $user = User::factory()->create();

        $this->post('/login', ['email' => $user->email, 'password' => 'wrong']);

        $this->assertDatabaseMissing('audit_logs', ['action' => 'auth.login']);
    }

    public function test_sensitive_values_are_redacted(): void
    {
        $user = User::factory()->create();

        app(AuditLogger::class)->record(
            'user.update', 'identity', $user,
            old: ['name' => 'A', 'password' => 'hash-lama'],
            new: ['name' => 'B', 'nested' => ['identity_number' => '7371000000000001']],
        );

        $log = AuditLog::query()->where('action', 'user.update')->firstOrFail();

        $this->assertSame('[REDACTED]', $log->old_values['password']);
        $this->assertSame('[REDACTED]', $log->new_values['nested']['identity_number']);
        $this->assertSame('B', $log->new_values['name']);
        $this->assertStringNotContainsString('7371000000000001', json_encode($log->getAttributes()));
    }
}
