import { type NavGroup, type NavItem } from '@/types';
import {
    Activity,
    BarChart3,
    Bell,
    Calculator,
    CalendarRange,
    Car,
    ClipboardList,
    Compass,
    CreditCard,
    FolderKanban,
    KeyRound,
    LayoutGrid,
    MapPin,
    ShieldAlert,
    ShieldCheck,
    UserCheck,
    Users,
    Wrench,
} from 'lucide-react';

export function buildNavGroups(permissions: string[]): NavGroup[] {
    const perms = new Set(permissions);
    const canAny = (...list: string[]) => list.some((p) => perms.has(p));

    const utama: NavItem[] = [
        { title: 'Beranda', url: '/dashboard', icon: LayoutGrid },
        { title: 'Notifikasi', url: '/notifications', icon: Bell },
        ...(canAny('customer.view-own') ? [{ title: 'Profil Pelanggan', url: '/customer/profile', icon: UserCheck }] : []),
    ];

    const operasional: NavItem[] = [
        ...(canAny('customer.view') ? [{ title: 'Pelanggan', url: '/admin/customers', icon: Users }] : []),
        ...(canAny('reservation.view', 'reservation.view-own', 'reservation.create')
            ? [{ title: 'Reservasi', url: '/reservations', icon: CalendarRange }]
            : []),
        ...(canAny('rental.view', 'rental.pickup', 'rental.return', 'rental.complete')
            ? [{ title: 'Transaksi Sewa', url: '/rentals', icon: KeyRound }]
            : []),
        ...(canAny('billing.invoice.view', 'billing.invoice.view-own', 'billing.payment.view', 'billing.payment.view-own')
            ? [{ title: 'Tagihan & Pembayaran', url: '/billing/invoices', icon: CreditCard }]
            : []),
        ...(canAny('pricing.view', 'pricing.manage-rules') ? [{ title: 'Tarif Otomatis', url: '/pricing', icon: Calculator }] : []),
        ...(canAny('risk.view', 'risk.review', 'risk.manage-rules') ? [{ title: 'Keamanan & Risiko', url: '/risk', icon: ShieldAlert }] : []),
    ];

    const analitikArmada: NavItem[] = [
        ...(canAny('fleet.view', 'fleet.create', 'fleet.update') ? [{ title: 'Armada', url: '/fleet/vehicles', icon: Car }] : []),
        ...(canAny('fleet.view', 'fleet.manage-categories')
            ? [{ title: 'Kategori Armada', url: '/fleet/categories', icon: FolderKanban }]
            : []),
        ...(canAny('maintenance.view', 'maintenance.execute', 'maintenance.manage-work-orders', 'maintenance.manage-schedules')
            ? [{ title: 'Perawatan Armada', url: '/maintenance', icon: Wrench }]
            : []),
        ...(canAny('maintenance.view') ? [{ title: 'Prediksi Servis', url: '/predictive-maintenance', icon: Activity }] : []),
        ...(canAny('monitoring.view', 'monitoring.manage-devices', 'monitoring.manage-geofences')
            ? [{ title: 'Pantau GPS', url: '/monitoring', icon: MapPin }]
            : []),
        ...(canAny('bi.view-full', 'bi.view-financial', 'bi.view-limited') ? [{ title: 'Laporan Bisnis', url: '/bi', icon: BarChart3 }] : []),
        ...(canAny('dss.view') ? [{ title: 'Rekomendasi Cabang', url: '/dss', icon: Compass }] : []),
    ];

    const administrasi: NavItem[] = [
        ...(canAny('rbac.manage') ? [{ title: 'Hak Akses & Cabang', url: '/admin/rbac', icon: ShieldCheck }] : []),
        ...(canAny('audit.view') ? [{ title: 'Catatan Aktivitas', url: '/audit-logs', icon: ClipboardList }] : []),
    ];

    return [
        { title: 'Utama', items: utama },
        { title: 'Operasional & Keuangan', items: operasional },
        { title: 'Laporan & Armada', items: analitikArmada },
        { title: 'Administrasi', items: administrasi },
    ].filter((group) => group.items.length > 0);
}
