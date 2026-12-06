import { AdminRentalDashboard, type AdminRentalDashboardData } from '@/components/dashboards/admin-rental-dashboard';
import { CustomerDashboard, type CustomerDashboardData } from '@/components/dashboards/customer-dashboard';
import { ExecutiveDashboard, type ExecutiveDashboardData } from '@/components/dashboards/executive-dashboard';
import { FinanceDashboard, type FinanceDashboardData } from '@/components/dashboards/finance-dashboard';
import { SysAdminDashboard, type SysAdminDashboardData } from '@/components/dashboards/sysadmin-dashboard';
import { TeknisiDashboard, type TeknisiDashboardData } from '@/components/dashboards/teknisi-dashboard';
import { PageHeader, PageShell } from '@/components/studio-ui';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, usePage } from '@inertiajs/react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
    },
];

export default function Dashboard({
    roleView = 'default',
    roleData = {},
}: {
    roleView?: 'customer' | 'admin_rental' | 'finance' | 'teknisi' | 'executive' | 'sysadmin' | 'default';
    roleData?: Record<string, unknown>;
}) {
    const { auth } = usePage<SharedData>().props;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="MOVARA" />
            {roleView === 'customer' && <CustomerDashboard userName={auth.user.name} data={roleData as unknown as CustomerDashboardData} />}
            {roleView === 'admin_rental' && (
                <AdminRentalDashboard userName={auth.user.name} data={roleData as unknown as AdminRentalDashboardData} />
            )}
            {roleView === 'finance' && <FinanceDashboard userName={auth.user.name} data={roleData as unknown as FinanceDashboardData} />}
            {roleView === 'teknisi' && <TeknisiDashboard userName={auth.user.name} data={roleData as unknown as TeknisiDashboardData} />}
            {roleView === 'executive' && (
                <ExecutiveDashboard userName={auth.user.name} data={roleData as unknown as ExecutiveDashboardData} />
            )}
            {roleView === 'sysadmin' && <SysAdminDashboard userName={auth.user.name} data={roleData as unknown as SysAdminDashboardData} />}
            {roleView === 'default' && (
                <PageShell>
                    <PageHeader title={`Selamat datang, ${auth.user.name}`} description="MOVARA — Vehicle Rental Management System" />
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Akun Anda belum memiliki role</CardTitle>
                            <CardDescription>
                                Hubungi System Administrator untuk menetapkan role dan cakupan akses Anda.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                </PageShell>
            )}
        </AppLayout>
    );
}
