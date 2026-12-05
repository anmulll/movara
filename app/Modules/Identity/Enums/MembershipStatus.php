<?php

namespace App\Modules\Identity\Enums;

enum MembershipStatus: string
{
    case Active = 'active';
    case Expired = 'expired';
    case Superseded = 'superseded';
    case Revoked = 'revoked';
}
