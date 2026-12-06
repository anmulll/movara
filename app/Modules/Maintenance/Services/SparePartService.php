<?php

namespace App\Modules\Maintenance\Services;

use App\Models\User;
use App\Modules\Audit\Services\AuditLogger;
use App\Modules\Maintenance\Exceptions\MaintenanceException;
use App\Modules\Maintenance\Models\SparePart;
use Illuminate\Support\Facades\DB;

class SparePartService
{
    public function __construct(
        private readonly AuditLogger $audit,
    ) {}

    public function create(array $data, User $actor): SparePart
    {
        $code = strtoupper(trim((string) $data['part_code']));
        if (SparePart::query()->where('part_code', $code)->exists()) {
            throw new MaintenanceException("Kode sparepart {$code} sudah terdaftar.");
        }

        $unitCost = round((float) ($data['default_unit_cost'] ?? 0), 2);
        if ($unitCost < 0) {
            throw new MaintenanceException('Harga default sparepart tidak boleh negatif.');
        }

        return DB::transaction(function () use ($data, $code, $unitCost, $actor) {
            $part = SparePart::create([
                'part_code' => $code,
                'name' => trim((string) $data['name']),
                'unit' => trim((string) ($data['unit'] ?? 'pcs')),
                'default_unit_cost' => $unitCost,
                'is_active' => (bool) ($data['is_active'] ?? true),
            ]);

            $this->audit->record(
                action: 'maintenance.spare_part.create',
                module: 'maintenance',
                subject: $part,
                old: null,
                new: $part->only(['part_code', 'name', 'unit', 'default_unit_cost', 'is_active']),
                userId: $actor->id,
            );

            return $part;
        });
    }
}
