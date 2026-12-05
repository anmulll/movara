import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Activity, BarChart3, Bell, Calculator, CalendarRange, ClipboardList, Compass, CreditCard, Folder, LayoutGrid, MapPin, ShieldAlert, ShieldCheck, UserCheck, Users, Wrench } from 'lucide-react';
import AppLogo from './app-logo';

const footerNavItems: NavItem[] = [
    {
        title: 'Repository MOVARA',
        url: 'https://github.com/anmulll/movara',
        icon: Folder,
    },
];

export function AppSidebar() {
    const { auth } = usePage<SharedData>().props;
    const perms = new Set(auth.permissions ?? []);

    const canAny = (...list: string[]) => list.some((p) => perms.has(p));

    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            url: '/dashboard',
            icon: LayoutGrid,
        },
        {
            title: 'Notifikasi',
            url: '/notifications',
            icon: Bell,
        },
        ...(canAny('customer.view-own')
            ? [{ title: 'Profil Pelanggan', url: '/customer/profile', icon: UserCheck }]
            : []),
        ...(canAny('customer.view')
            ? [{ title: 'Pelanggan', url: '/admin/customers', icon: Users }]
            : []),
        ...(canAny('reservation.view', 'reservation.view-own', 'reservation.create')
            ? [{ title: 'Reservasi', url: '/reservations', icon: CalendarRange }]
            : []),
        ...(canAny('billing.invoice.view', 'billing.invoice.view-own', 'billing.payment.view', 'billing.payment.view-own')
            ? [{ title: 'Pembayaran & Invoice', url: '/billing/invoices', icon: CreditCard }]
            : []),
        ...(canAny('pricing.view', 'pricing.manage-rules')
            ? [{ title: 'Dynamic Pricing', url: '/pricing', icon: Calculator }]
            : []),
        ...(canAny('risk.view', 'risk.review', 'risk.manage-rules')
            ? [{ title: 'Risk & Fraud', url: '/risk', icon: ShieldAlert }]
            : []),
        ...(canAny('maintenance.view', 'maintenance.execute', 'maintenance.manage-work-orders', 'maintenance.manage-schedules')
            ? [{ title: 'Maintenance', url: '/maintenance', icon: Wrench }]
            : []),
        ...(canAny('maintenance.view')
            ? [{ title: 'Predictive Maintenance', url: '/predictive-maintenance', icon: Activity }]
            : []),
        ...(canAny('monitoring.view', 'monitoring.manage-devices', 'monitoring.manage-geofences')
            ? [{ title: 'GPS Monitoring', url: '/monitoring', icon: MapPin }]
            : []),
        ...(canAny('bi.view-full', 'bi.view-financial', 'bi.view-limited')
            ? [{ title: 'BI Dashboard', url: '/bi', icon: BarChart3 }]
            : []),
        ...(canAny('dss.view')
            ? [{ title: 'Decision Support', url: '/dss', icon: Compass }]
            : []),
        ...(canAny('rbac.manage')
            ? [{ title: 'RBAC & Cabang', url: '/admin/rbac', icon: ShieldCheck }]
            : []),
        ...(canAny('audit.view')
            ? [{ title: 'Audit Log', url: '/audit-logs', icon: ClipboardList }]
            : []),
    ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
