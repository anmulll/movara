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
import { type Appearance, type ColorPreset, useAppearance } from '@/hooks/use-appearance';
import { useInitials } from '@/hooks/use-initials';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import {
    Bell,
    CalendarRange,
    Car,
    Compass,
    CreditCard,
    LogOut,
    Menu,
    Monitor,
    Moon,
    Settings,
    SlidersHorizontal,
    Sun,
    UserCheck,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';

const PRIMARY_NAV = [
    { title: 'Eksplorasi', url: '/dashboard', icon: Compass },
    { title: 'Armada', url: '/catalog', icon: Car },
    { title: 'Perjalanan Saya', url: '/reservations', icon: CalendarRange },
];

const PRESETS: { id: ColorPreset; label: string; swatch: string }[] = [
    { id: 'default', label: 'Klasik', swatch: 'bg-neutral-900 dark:bg-neutral-100' },
    { id: 'tangerine', label: 'Oranye Hangat', swatch: 'bg-orange-600' },
    { id: 'soft-pop', label: 'Ungu Modern', swatch: 'bg-violet-600' },
];

const APPEARANCES: { id: Appearance; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Terang', icon: Sun },
    { id: 'dark', label: 'Gelap', icon: Moon },
    { id: 'system', label: 'Otomatis', icon: Monitor },
];

export default function CustomerPortalLayout({
    children,
}: {
    children: ReactNode;
    breadcrumbs?: BreadcrumbItem[];
}) {
    const page = usePage<SharedData>();
    const { auth } = page.props;
    const getInitials = useInitials();
    const { appearance, updateAppearance, preset, updatePreset } = useAppearance();
    const [customizeOpen, setCustomizeOpen] = useState(false);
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

    return (
        <div className="bg-background text-foreground flex min-h-screen flex-col">
            <header className="border-border/80 bg-background/80 sticky top-0 z-30 border-b backdrop-blur-xl">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                    <Link href="/dashboard" className="flex items-center gap-2.5 font-semibold tracking-tight">
                        <div className="relative flex size-7 shrink-0 items-center justify-center text-foreground">
                            <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                            <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                        </div>
                        <span className="text-base font-semibold tracking-tight">MOVARA</span>
                    </Link>

                    <nav className="border-border bg-muted/40 hidden items-center gap-1 rounded-full border p-1 md:flex">
                        {PRIMARY_NAV.map((item) => {
                            const active = isActiveLink(item.url);
                            return (
                                <Link
                                    key={item.url}
                                    href={item.url}
                                    className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                                        active
                                            ? 'bg-background text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <item.icon className="size-3.5" />
                                    <span>{item.title}</span>
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="flex items-center gap-1.5">
                        <Button
                            asChild
                            variant="ghost"
                            size="icon"
                            className="size-9 rounded-full"
                            aria-label="Notifikasi"
                            title="Notifikasi"
                        >
                            <Link href="/notifications">
                                <Bell className="size-4" />
                            </Link>
                        </Button>

                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-9 rounded-full"
                            onClick={() => updateAppearance(isDarkActive ? 'light' : 'dark')}
                            aria-label="Toggle theme"
                        >
                            {isDarkActive ? <Sun className="size-4" /> : <Moon className="size-4" />}
                        </Button>

                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-9 rounded-full"
                            onClick={() => setCustomizeOpen(true)}
                            aria-label="Customize theme"
                            title="Tema & Warna"
                        >
                            <SlidersHorizontal className="size-4" />
                        </Button>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" className="h-9 gap-2 rounded-full pl-1.5 pr-3">
                                    <Avatar className="size-6">
                                        <AvatarFallback className="bg-primary text-primary-foreground text-[11px] font-semibold">
                                            {getInitials(auth.user.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="hidden max-w-24 truncate text-xs font-medium sm:inline">{auth.user.name}</span>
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
                                        Profil &amp; Verifikasi KYC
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
                            aria-label="Menu"
                        >
                            <Menu className="size-4" />
                        </Button>
                    </div>
                </div>
            </header>

            <main className="mx-auto w-full max-w-6xl flex-1">{children}</main>

            <footer className="border-border/80 mt-14 border-t py-8">
                <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6">
                    <div className="flex items-center gap-2 font-medium text-foreground">
                        <span>MOVARA</span>
                        <span className="text-muted-foreground font-normal">• Sewa Kendaraan Multi-Cabang</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                        <Link href="/catalog" className="hover:text-foreground">Armada</Link>
                        <Link href="/reservations" className="hover:text-foreground">Perjalanan Saya</Link>
                        <Link href="/billing/invoices" className="hover:text-foreground">Tagihan</Link>
                        <Link href="/customer/profile" className="hover:text-foreground">Profil</Link>
                    </div>
                </div>
            </footer>

            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
                <SheetContent side="left" className="w-72">
                    <SheetHeader>
                        <SheetTitle>MOVARA</SheetTitle>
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
                            Tagihan &amp; Invoice
                        </Link>
                        <Link
                            href="/customer/profile"
                            onClick={() => setMobileNavOpen(false)}
                            className="hover:bg-muted flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm"
                        >
                            <UserCheck className="size-4" />
                            Profil &amp; Verifikasi
                        </Link>
                    </div>
                </SheetContent>
            </Sheet>

            <Sheet open={customizeOpen} onOpenChange={setCustomizeOpen}>
                <SheetContent side="right" className="w-80 sm:max-w-sm">
                    <SheetHeader>
                        <SheetTitle>Tema &amp; Warna</SheetTitle>
                        <SheetDescription>Sesuaikan tampilan portal sesuai selera Anda.</SheetDescription>
                    </SheetHeader>
                    <div className="mt-6 space-y-6 px-4">
                        <div className="space-y-2.5">
                            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Aksen Warna</p>
                            <div className="grid grid-cols-1 gap-2">
                                {PRESETS.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => updatePreset(item.id)}
                                        className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                                            preset === item.id ? 'border-primary bg-muted font-medium' : 'border-border hover:bg-muted/60'
                                        }`}
                                    >
                                        <span className={`size-4 rounded-full ${item.swatch}`} />
                                        <span>{item.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-2.5">
                            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Mode Tampilan</p>
                            <div className="grid grid-cols-3 gap-2">
                                {APPEARANCES.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => updateAppearance(item.id)}
                                        className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs transition-colors ${
                                            appearance === item.id ? 'border-primary bg-muted font-medium' : 'border-border hover:bg-muted/60'
                                        }`}
                                    >
                                        <item.icon className="size-4" />
                                        <span>{item.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    );
}
