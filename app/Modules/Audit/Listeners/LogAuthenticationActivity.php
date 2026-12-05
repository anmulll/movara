<?php

namespace App\Modules\Audit\Listeners;

use App\Modules\Audit\Services\AuditLogger;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;

class LogAuthenticationActivity
{
    public function __construct(private AuditLogger $audit) {}

    public function handleLogin(Login $event): void
    {
        $this->audit->record('auth.login', 'auth', $event->user, userId: $event->user->getAuthIdentifier());
    }

    public function handleLogout(Logout $event): void
    {
        if ($event->user === null) {
            return;
        }

        $this->audit->record('auth.logout', 'auth', $event->user, userId: $event->user->getAuthIdentifier());
    }
}
