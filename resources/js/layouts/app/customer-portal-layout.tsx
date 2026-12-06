import { Breadcrumbs } from '@/components/breadcrumbs';
import { MOVARA_EASE } from '@/components/motion-primitives';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAppearance } from '@/hooks/use-appearance';
import { useInitials } from '@/hooks/use-initials';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    Bell,
    CalendarRange,
    Car,
    Compass,
    CreditCard,
    Headphones,
    LogOut,
    Menu,
    Moon,
    Settings,
    Sun,
    UserCheck,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';

const PRIMARY_NAV = [
    { title: 'Beranda', url: '/dashboard', icon: Compass },
    { title: 'Katalog Armada', url: '/catalog', icon: Car },
    { title: 'Perjalanan Saya', url: '/reservations', icon: CalendarRange },
];

export default function CustomerPortalLayout({
    children,
    breadcrumbs = [],
}: {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}) {
    const page = usePage<SharedData & { unreadNotificationsCount?: number }>();
    const { auth } = page.props;
    const unreadCount = Number(page.props.unreadNotificationsCount ?? 0);
    const getInitials = useInitials();
    const { appearance, updateAppearance } = useAppearance();
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    const isDarkActive =
        appearance === 'dark' ||
        (appearance === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const handleLogout = () => {
        router.post('/logout');
    };

    const isActiveLink = (url: string) => {
        if (url === '/dashboard') return page.url === '/dashboard';
        if (url === '/reservations') return page.url.startsWith('/reservations') || page.url.startsWith('/billing');
        return page.url.startsWith(url);
    };

    const showBreadcrumbs = breadcrumbs.length > 1 && page.url !== '/dashboard';
    const isVehicleDetailPage = /^\/catalog\/\d+/.test(page.url);
    const mobileBottomNavItems = [
        { title: 'Beranda', url: '/dashboard', icon: Compass },
        { title: 'Katalog', url: '/catalog', icon: Car },
        { title: 'Perjalanan', url: '/reservations', icon: CalendarRange },
        { title: 'Profil', url: '/customer/profile', icon: UserCheck },
    ];

    return (
        <div className="bg-background text-foreground flex min-h-screen flex-col">
            <header className="border-border/80 bg-background/90 sticky top-0 z-40 border-b backdrop-blur-xl">
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                    <Link href="/dashboard" className="flex items-center gap-2.5 font-semibold tracking-tight">
                        <div className="text-primary relative flex size-7 shrink-0 items-center justify-center">
                            <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                            <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                        </div>
                        <span className="text-base font-semibold tracking-tight">MOVARA</span>
                    </Link>

                    <nav aria-label="Navigasi utama" className="border-border bg-muted/60 hidden items-center gap-1 rounded-full border p-1 md:flex">
                        {PRIMARY_NAV.map((item) => {
                            const active = isActiveLink(item.url);
                            return (
                                <Link
                                    key={item.url}
                                    href={item.url}
                                    className={`relative flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                                        active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    {active && (
                                        <motion.span
                                            layoutId="customer-nav-pill"
                                            transition={{ duration: 0.28, ease: MOVARA_EASE }}
                                            className="bg-card absolute inset-0 rounded-full shadow-xs"
                                        />
                                    )}
                                    <item.icon className="relative z-10 size-3.5" />
                                    <span className="relative z-10">{item.title}</span>
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="flex items-center gap-1.5">
                        <Button
                            asChild
                            variant="ghost"
                            size="icon"
                            className="relative size-9 rounded-full"
                            aria-label={unreadCount > 0 ? `Notifikasi (${unreadCount} belum dibaca)` : 'Notifikasi'}
                            title="Notifikasi"
                        >
                            <Link href="/notifications">
                                <Bell className="size-4" />
                                {unreadCount > 0 && (
                                    <span className="bg-primary text-primary-foreground absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none tabular-nums">
                                        {unreadCount > 99 ? '99+' : unreadCount}
                                    </span>
                                )}
                            </Link>
                        </Button>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" className="h-9 gap-2 rounded-full pl-1.5 pr-3">
                                    <Avatar className="size-6">
                                        <AvatarFallback className="bg-primary text-primary-foreground text-[11px] font-semibold">
                                            {getInitials(auth.user.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="hidden max-w-28 truncate text-xs font-medium sm:inline">{auth.user.name}</span>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuLabel>
                                    <div className="font-medium">{auth.user.name}</div>
                                    <div className="text-muted-foreground text-xs font-normal">{auth.user.email}</div>
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem asChild>
                                    <Link href="/customer/profile">
                                        <UserCheck className="mr-2 size-4" />
                                        Profil &amp; Verifikasi
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link href="/billing/invoices">
                                        <CreditCard className="mr-2 size-4" />
                                        Tagihan &amp; Pembayaran
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link href="/notifications">
                                        <Bell className="mr-2 size-4" />
                                        Inbox Notifikasi
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                    <Link href="/settings/profile">
                                        <Settings className="mr-2 size-4" />
                                        Pengaturan Akun
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateAppearance(isDarkActive ? 'light' : 'dark')}>
                                    {isDarkActive ? <Sun className="mr-2 size-4" /> : <Moon className="mr-2 size-4" />}
                                    {isDarkActive ? 'Mode Terang' : 'Mode Gelap'}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive">
                                    <LogOut className="mr-2 size-4" />
                                    Keluar
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-9 rounded-full md:hidden"
                            onClick={() => setMobileNavOpen(true)}
                            aria-label="Buka menu navigasi"
                        >
                            <Menu className="size-4" />
                        </Button>
                    </div>
                </div>

                {showBreadcrumbs && (
                    <div className="border-border/60 bg-muted/25 border-t">
                        <div className="mx-auto flex h-9 max-w-7xl items-center px-4 sm:px-6 lg:px-8">
                            <Breadcrumbs breadcrumbs={breadcrumbs} />
                        </div>
                    </div>
                )}
            </header>

            <main className="w-full flex-1">{children}</main>

            <footer className={`border-border bg-card/60 mt-16 border-t py-10 ${isVehicleDetailPage ? 'pb-28 lg:pb-10' : 'pb-24 md:pb-10'}`}>
                <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-4 lg:px-8">
                    <div className="space-y-2.5 md:col-span-2">
                        <div className="flex items-center gap-2 font-semibold tracking-tight">
                            <span className="text-primary">MOVARA</span>
                        </div>
                        <p className="text-muted-foreground max-w-sm text-xs leading-relaxed">
                            Layanan sewa kendaraan multi-cabang dengan armada terawat, harga transparan sejak awal, dan pembayaran online yang aman.
                        </p>
                    </div>
                    <div className="space-y-2 text-xs">
                        <div className="font-semibold">Layanan Pelanggan</div>
                        <div className="text-muted-foreground flex flex-col gap-1.5">
                            <Link href="/catalog" className="hover:text-foreground">
                                Katalog Armada
                            </Link>
                            <Link href="/reservations" className="hover:text-foreground">
                                Perjalanan Saya
                            </Link>
                            <Link href="/billing/invoices" className="hover:text-foreground">
                                Tagihan &amp; Pembayaran
                            </Link>
                            <Link href="/customer/profile?tab=documents" className="hover:text-foreground">
                                Verifikasi KTP &amp; SIM
                            </Link>
                        </div>
                    </div>
                    <div className="space-y-2 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold">
                            <Headphones className="text-primary size-3.5" />
                            Butuh Bantuan?
                        </div>
                        <p className="text-muted-foreground leading-relaxed">
                            Layanan bantuan &amp; darurat 24 jam tersedia untuk seluruh perjalanan aktif.
                        </p>
                        <div className="text-foreground font-medium">Layanan Pelanggan: 0800-1-MOVARA</div>
                        <div className="text-muted-foreground">Jam operasional cabang: 07:00 – 21:00 WITA</div>
                    </div>
                </div>
            </footer>

            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
                <SheetContent side="left" className="w-72">
                    <SheetHeader>
                        <SheetTitle className="text-primary">MOVARA</SheetTitle>
                        <SheetDescription>Portal Pelanggan</SheetDescription>
                    </SheetHeader>
                    <div className="mt-4 flex flex-col gap-1 px-2">
                        {PRIMARY_NAV.map((item) => (
                            <Link
                                key={item.url}
                                href={item.url}
                                onClick={() => setMobileNavOpen(false)}
                                className="hover:bg-muted flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium"
                            >
                                <item.icon className="size-4" />
                                {item.title}
                            </Link>
                        ))}
                        <div className="bg-border my-2 h-px" />
                        <Link
                            href="/billing/invoices"
                            onClick={() => setMobileNavOpen(false)}
                            className="hover:bg-muted flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm"
                        >
                            <CreditCard className="size-4" />
                            Tagihan &amp; Pembayaran
                        </Link>
                        <Link
                            href="/customer/profile?tab=documents"
                            onClick={() => setMobileNavOpen(false)}
                            className="hover:bg-muted flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm"
                        >
                            <UserCheck className="size-4" />
                            Verifikasi KTP &amp; SIM
                        </Link>
                    </div>
                </SheetContent>
            </Sheet>

            {!isVehicleDetailPage && (
                <nav
                    aria-label="Navigasi cepat mobile"
                    className="border-border/80 bg-background/95 fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden"
                >
                    {mobileBottomNavItems.map((item) => {
                        const active =
                            item.url === '/customer/profile'
                                ? page.url.startsWith('/customer/profile')
                                : isActiveLink(item.url);
                        return (
                            <Link
                                key={item.url}
                                href={item.url}
                                className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium transition-colors ${
                                    active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <item.icon className={`size-5 ${active ? 'stroke-[2.25]' : ''}`} />
                                <span className="truncate">{item.title}</span>
                            </Link>
                        );
                    })}
                </nav>
            )}
        </div>
    );
}
