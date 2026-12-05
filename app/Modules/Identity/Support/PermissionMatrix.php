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
                'billing.invoice.view-own', 'billing.payment.create-own', 'billing.payment.view-own', 'billing.refund.request-own',
            ],
            RoleName::AdminRental->value => [
                'reservation.view', 'reservation.create', 'reservation.update', 'reservation.cancel',
                'pricing.view', 'risk.view', 'risk.review', 'bi.view-limited',
                'customer.view', 'customer.verify', 'customer.manage-membership', 'customer.manage-status',
                'billing.invoice.view', 'billing.payment.view',
                'maintenance.view', 'maintenance.manage-schedules', 'maintenance.manage-work-orders',
                'maintenance.verify', 'maintenance.manage-spare-parts',
                'monitoring.view', 'monitoring.manage-devices', 'monitoring.manage-geofences', 'monitoring.simulate',
                // Fleet (PR-002) — usulan Yusuf, perlu konfirmasi PM.
                'fleet.view', 'fleet.create', 'fleet.update', 'fleet.change-status',
                // Rental (PR-004) — usulan Yusuf, perlu konfirmasi PM.
                'rental.view', 'rental.pickup', 'rental.return', 'rental.complete',
            ],
            RoleName::ManagerCabang->value => [
                'reservation.view', 'reservation.approve',
                'pricing.view', 'pricing.manage-rules',
                'risk.view', 'risk.review', 'risk.manage-rules',
                'bi.view-full', 'dss.view', 'audit.view',
                'customer.view', 'customer.verify', 'customer.manage-membership', 'customer.manage-status',
                'billing.invoice.view', 'billing.payment.view', 'billing.refund.approve',
                'maintenance.view', 'maintenance.manage-schedules', 'maintenance.manage-work-orders',
                'maintenance.verify', 'maintenance.manage-spare-parts',
                'monitoring.view', 'monitoring.manage-devices', 'monitoring.manage-geofences', 'monitoring.simulate',
                // Fleet (PR-002) — usulan Yusuf, perlu konfirmasi PM.
                'fleet.view', 'fleet.create', 'fleet.update', 'fleet.delete',
                'fleet.change-status', 'fleet.manage-categories',
                // Rental (PR-004) — usulan Yusuf, perlu konfirmasi PM.
                'rental.view', 'rental.pickup', 'rental.return', 'rental.complete',
            ],
            RoleName::FinanceStaff->value => [
                'reservation.view', 'pricing.view', 'bi.view-financial',
                'customer.view',
                'billing.invoice.view', 'billing.invoice.create',
                'billing.payment.view', 'billing.payment.reconcile',
                'billing.refund.request', 'billing.refund.approve',
                'rental.view',
            ],
            RoleName::Teknisi->value => [
                'maintenance.view', 'maintenance.execute', 'maintenance.manage-spare-parts',
                // Fleet (PR-002): hanya lihat & masuk/keluar Maintenance.
                'fleet.view', 'fleet.set-maintenance',
                'rental.view',
            ],
            RoleName::Owner->value => [
                'reservation.view',
                'pricing.view', 'pricing.manage-rules',
                'risk.view', 'risk.review', 'risk.manage-rules',
                'bi.view-full', 'dss.view', 'audit.view',
                'customer.view',
                'billing.invoice.view', 'billing.payment.view',
                'maintenance.view',
                'monitoring.view',
                'fleet.view',
                'rental.view',
            ],
            RoleName::SystemAdministrator->value => [
                'rbac.manage',
            ],
        ];
    }
}
