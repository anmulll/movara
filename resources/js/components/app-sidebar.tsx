import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Button } from '@/components/ui/button';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { buildNavGroups } from '@/lib/navigation';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import AppLogo from './app-logo';

function resolveWorkspaceLabel(roles: string[]): string {
    if (roles.includes('System Administrator')) return 'System Governance';
    if (roles.includes('Owner')) return 'Executive Owner';
    if (roles.includes('Manager Cabang')) return 'Manajemen Cabang';
    if (roles.includes('Finance Staff')) return 'Keuangan & Billing';
    if (roles.includes('Admin Rental')) return 'Operasional Cabang';
    if (roles.includes('Teknisi')) return 'Bengkel & Servis';
    return 'MOVARA Workspace';
}

export function AppSidebar() {
    const { auth } = usePage<SharedData>().props;
    const perms = new Set(auth.permissions ?? []);
    const navGroups = buildNavGroups(auth.permissions ?? []);
    const canCreateReservation = perms.has('reservation.create');
    const workspaceLabel = resolveWorkspaceLabel(auth.roles ?? []);

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader className="gap-2">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>

                <div className="px-2 group-data-[collapsible=icon]:hidden">
                    <span className="border-border bg-muted text-muted-foreground inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium">
                        {workspaceLabel}
                    </span>
                </div>

                {canCreateReservation && (
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="w-full justify-center gap-2 shadow-xs group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0"
                    >
                        <Link href="/reservations/create" prefetch title="Buat Reservasi Baru">
                            <Plus className="size-4 shrink-0" />
                            <span className="group-data-[collapsible=icon]:hidden">Buat Reservasi</span>
                        </Link>
                    </Button>
                )}
            </SidebarHeader>

            <SidebarContent>
                {navGroups.map((group) => (
                    <NavMain key={group.title} label={group.title} items={group.items} />
                ))}
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
