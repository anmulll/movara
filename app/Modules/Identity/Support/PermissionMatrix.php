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
    public const OPEN_PERMISSIONS = [];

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
                'customer.view-own', 'customer.update-own', 'customer.review-own',
            ],
            RoleName::AdminRental->value => [
                'reservation.view', 'reservation.create', 'reservation.update', 'reservation.cancel',
                'pricing.view', 'risk.view', 'risk.review', 'bi.view-limited',
                'customer.view', 'customer.verify', 'customer.manage-membership', 'customer.manage-status',
            ],
            RoleName::ManagerCabang->value => [
                'reservation.view', 'reservation.approve',
                'pricing.view', 'pricing.manage-rules',
                'risk.view', 'risk.review', 'risk.manage-rules',
                'bi.view-full', 'dss.view', 'audit.view',
                'customer.view', 'customer.verify', 'customer.manage-membership', 'customer.manage-status',
            ],
            RoleName::FinanceStaff->value => [
                'reservation.view', 'pricing.view', 'bi.view-financial',
                'customer.view',
            ],
            RoleName::Teknisi->value => [],
            RoleName::Owner->value => [
                'reservation.view',
                'pricing.view', 'pricing.manage-rules',
                'risk.view', 'risk.review', 'risk.manage-rules',
                'bi.view-full', 'dss.view', 'audit.view',
                'customer.view',
            ],
            RoleName::SystemAdministrator->value => [
                'rbac.manage',
            ],
        ];
    }
}