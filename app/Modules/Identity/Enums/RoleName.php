<?php

namespace App\Modules\Identity\Enums;

enum RoleName: string
{
    case Customer = 'Customer';
    case AdminRental = 'Admin Rental';
    case ManagerCabang = 'Manager Cabang';
    case FinanceStaff = 'Finance Staff';
    case Teknisi = 'Teknisi';
    case Owner = 'Owner';
    case SystemAdministrator = 'System Administrator';

    /** Role yang melihat seluruh cabang (DERIVED dari PRD: Owner melihat dashboard bisnis penuh). */
    public function hasGlobalBranchScope(): bool
    {
        return $this === self::Owner;
    }
}
