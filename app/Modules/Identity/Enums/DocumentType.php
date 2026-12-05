<?php

namespace App\Modules\Identity\Enums;

enum DocumentType: string
{
    case IdentityCard = 'identity_card';
    case DriverLicense = 'driver_license';
    case Passport = 'passport';
}
