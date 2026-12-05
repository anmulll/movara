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
                'maintenance.view', 'maintenance.manage-schedules', 'maintenance.manage-work-orders',
                'maintenance.verify', 'maintenance.manage-spare-parts',
            ],
            RoleName::ManagerCabang->value => [
                // reservation.approve masih OPEN secara detail; diberikan sesuai matriks yang disetujui.
                'reservation.view', 'reservation.approve',
                'pricing.view', 'risk.view', 'risk.review',
                'bi.view-full', 'dss.view', 'audit.view',
                'maintenance.view', 'maintenance.manage-schedules', 'maintenance.manage-work-orders',
                'maintenance.verify', 'maintenance.manage-spare-parts',
            ],
            RoleName::FinanceStaff->value => [
                'reservation.view', 'pricing.view', 'bi.view-financial',
            ],
            RoleName::Teknisi->value => [
                'maintenance.view', 'maintenance.execute', 'maintenance.manage-spare-parts',
            ],
            RoleName::Owner->value => [
                'reservation.view', 'pricing.view', 'bi.view-full', 'dss.view', 'audit.view',
                'maintenance.view',
            ],
            RoleName::SystemAdministrator->value => [
                'rbac.manage',
            ],
        ];
    }
}