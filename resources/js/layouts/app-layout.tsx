import AppSidebarLayout from '@/layouts/app/app-sidebar-layout';
import CustomerPortalLayout from '@/layouts/app/customer-portal-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { usePage } from '@inertiajs/react';

interface AppLayoutProps {
    children: React.ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}

const STAFF_ROLES = new Set(['Admin Rental', 'Manager Cabang', 'Finance Staff', 'Teknisi', 'Owner', 'System Administrator']);

export default function AppLayout({ children, breadcrumbs, ...props }: AppLayoutProps) {
    const { auth } = usePage<SharedData>().props;
    const roles = auth?.roles ?? [];
    const isCustomerOnly = roles.includes('Customer') && !roles.some((r) => STAFF_ROLES.has(r));

    if (isCustomerOnly) {
        return (
            <CustomerPortalLayout breadcrumbs={breadcrumbs} {...props}>
                {children}
            </CustomerPortalLayout>
        );
    }

    return (
        <AppSidebarLayout breadcrumbs={breadcrumbs} {...props}>
            {children}
        </AppSidebarLayout>
    );
}
