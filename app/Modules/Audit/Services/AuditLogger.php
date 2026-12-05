<?php

namespace App\Modules\Audit\Services;

use App\Modules\Audit\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

class AuditLogger
{
    /** Field sensitif yang tidak boleh masuk audit log. */
    private const SENSITIVE_KEYS = [
        'password', 'password_confirmation', 'remember_token', 'token', 'secret',
        'api_key', 'secret_key', 'identity_number', 'identity_number_ciphertext',
        'sim_number', 'sim_number_ciphertext', 'card_number', 'cvv',
    ];

    public function record(
        string $action,
        string $module,
        ?Model $subject = null,
        ?array $old = null,
        ?array $new = null,
        ?int $userId = null,
        ?int $branchId = null,
    ): AuditLog {
        $request = request();

        return AuditLog::create([
            'user_id' => $userId ?? Auth::id(),
            'branch_id' => $branchId,
            'action' => $action,
            'module' => $module,
            'record_id' => $subject?->getKey(),
            'auditable_type' => $subject ? $subject::class : null,
            'auditable_id' => $subject?->getKey(),
            'old_values' => $old === null ? null : $this->sanitize($old),
            'new_values' => $new === null ? null : $this->sanitize($new),
            'ip_address' => $request?->ip(),
            'user_agent' => $request ? mb_substr((string) $request->userAgent(), 0, 500) : null,
        ]);
    }

    public function sanitize(array $values): array
    {
        foreach ($values as $key => $value) {
            if (in_array(strtolower((string) $key), self::SENSITIVE_KEYS, true)) {
                $values[$key] = '[REDACTED]';
            } elseif (is_array($value)) {
                $values[$key] = $this->sanitize($value);
            }
        }

        return $values;
    }
}
