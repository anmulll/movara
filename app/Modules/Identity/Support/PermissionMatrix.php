<?php

namespace App\Modules\Identity\Support;

use App\Modules\Identity\Enums\RoleName;

/**
 * Matriks permission awal (DERIVED dari PRD 3.1, disetujui PM).
 * Permission berstatus OPEN dibuat tetapi tidak diberikan ke role mana pun
 * (lihat docs/decision-log.md).
 */
final class PermissionMatrix
{
    /** Permission yang dibuat meskipun belum diberikan ke role (OPEN). */
    public const OPEN_PERMISSIONS = [
        'pricing.manage-rules',
        'risk.manage-rules',
    ];

    public static function all(): array
    {
        return array_values(array_unique([
            ...array_merge(...array_values(self::rolePermissions())),
            ...self::OPEN_PERMISSIONS,
        ]));
    }

    /** @return array<string, list<string>> role => permissions */
    public static function rolePermissions(): array
    {
        return [
            RoleName::Customer->value => [
                'reservation.view-own', 'reservation.create', 'reservation.cancel-own',
            ],
            RoleName::AdminRental->value => [
                'reservation.view', 'reservation.create', 'reservation.update', 'reservation.cancel',
                'pricing.view', 'risk.view', 'risk.review', 'bi.view-limited',
                // Fleet (PR-002)
                'fleet.view', 'fleet.create', 'fleet.update', 'fleet.change-status',
            ],
            RoleName::ManagerCabang->value => [
                // reservation.approve masih OPEN secara detail; diberikan sesuai matriks yang disetujui.
                'reservation.view', 'reservation.approve',
                'pricing.view', 'risk.view', 'risk.review',
                'bi.view-full', 'dss.view', 'audit.view',
                // Fleet (PR-002)
                'fleet.view', 'fleet.create', 'fleet.update', 'fleet.delete',
                'fleet.change-status', 'fleet.manage-categories',
            ],
            RoleName::FinanceStaff->value => [
                'reservation.view', 'pricing.view', 'bi.view-financial',
            ],
            RoleName::Teknisi->value => [
                // Fleet (PR-002): hanya lihat & masuk/keluar Maintenance.
                'fleet.view', 'fleet.set-maintenance',
            ],
            RoleName::Owner->value => [
                'reservation.view', 'pricing.view', 'bi.view-full', 'dss.view', 'audit.view',
                'fleet.view',
            ],
            RoleName::SystemAdministrator->value => [
                'rbac.manage',
            ],
        ];
    }
}
