import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import { Button } from '@/components/ui/button';
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { buildNavGroups } from '@/lib/navigation';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Folder, Plus } from 'lucide-react';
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
    const navGroups = buildNavGroups(auth.permissions ?? []);
    const canCreateReservation = perms.has('reservation.create');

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
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
