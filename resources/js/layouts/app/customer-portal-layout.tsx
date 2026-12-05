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
import { Bell, CalendarPlus, CalendarRange, Car, CreditCard, Home, LogOut, Menu, Monitor, Moon, Settings, SlidersHorizontal, Sun, UserCheck } from 'lucide-react';
import { type ReactNode, useState } from 'react';

const CUSTOMER_NAV = [
    { title: 'Beranda', url: '/dashboard', icon: Home },
    { title: 'Katalog Armada', url: '/catalog', icon: Car },
    { title: 'Reservasi Saya', url: '/reservations', icon: CalendarRange },
    { title: 'Tagihan', url: '/billing/invoices', icon: CreditCard },
    { title: 'Profil & Verifikasi', url: '/customer/profile', icon: UserCheck },
    { title: 'Notifikasi', url: '/notifications', icon: Bell },
];

const PRESETS: { id: ColorPreset; label: string; swatch: string }[] = [
    { id: 'default', label: 'Default', swatch: 'bg-neutral-900 dark:bg-neutral-100' },
    { id: 'tangerine', label: 'Tangerine', swatch: 'bg-orange-600' },
    { id: 'soft-pop', label: 'Soft Pop', swatch: 'bg-violet-600' },
];

const APPEARANCES: { id: Appearance; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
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

    return (
        <div className="bg-background text-foreground flex min-h-screen flex-col">
            <header className="border-border bg-background/85 sticky top-0 z-30 border-b backdrop-blur-md">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                    <div className="flex items-center gap-6">
                        <Link href="/dashboard" className="flex items-center gap-2.5 font-semibold tracking-tight">
                            <div className="relative flex size-7 shrink-0 items-center justify-center text-foreground">
                                <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                                <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                            </div>
                            <span className="text-base font-semibold tracking-tight">MOVARA</span>
                        </Link>

                        <nav className="hidden items-center gap-1 md:flex">
                            {CUSTOMER_NAV.map((item) => {
                                const active = item.url === '/dashboard' ? page.url === '/dashboard' : page.url.startsWith(item.url);
                                return (
                                    <Link
                                        key={item.url}
                                        href={item.url}
                                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors ${
                                            active
                                                ? 'bg-muted text-foreground font-medium'
                                                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                                        }`}
                                    >
                                        <item.icon className="size-4" />
                                        <span>{item.title}</span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button asChild size="sm" className="hidden sm:inline-flex">
                            <Link href="/reservations/create">
                                <CalendarPlus className="size-4" />
                                Sewa Mobil
                            </Link>
                        </Button>

                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() => updateAppearance(isDarkActive ? 'light' : 'dark')}
                            aria-label="Toggle theme"
                        >
                            {isDarkActive ? <Sun className="size-4" /> : <Moon className="size-4" />}
                        </Button>

                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() => setCustomizeOpen(true)}
                            aria-label="Customize theme"
                        >
                            <SlidersHorizontal className="size-4" />
                        </Button>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-9 gap-2 rounded-full px-2">
                                    <Avatar className="size-7">
                                        <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                                            {getInitials(auth.user.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="hidden max-w-28 truncate text-sm font-medium lg:inline">{auth.user.name}</span>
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
                            className="size-8 md:hidden"
                            onClick={() => setMobileNavOpen(true)}
                            aria-label="Menu"
                        >
                            <Menu className="size-4" />
                        </Button>
                    </div>
                </div>
            </header>

            <main className="mx-auto w-full max-w-6xl flex-1">{children}</main>

            <footer className="border-border mt-12 border-t py-6">
                <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs sm:flex-row sm:px-6">
                    <span>MOVARA — Layanan Sewa Kendaraan Terpadu</span>
                    <span>Portal Pelanggan</span>
                </div>
            </footer>

            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
                <SheetContent side="left" className="w-72">
                    <SheetHeader>
                        <SheetTitle>Menu MOVARA</SheetTitle>
                        <SheetDescription>Portal Pelanggan</SheetDescription>
                    </SheetHeader>
                    <div className="mt-4 flex flex-col gap-1 px-2">
                        <Button asChild size="sm" className="mb-3">
                            <Link href="/reservations/create" onClick={() => setMobileNavOpen(false)}>
                                <CalendarPlus className="size-4" />
                                Sewa Mobil Sekarang
                            </Link>
                        </Button>
                        {CUSTOMER_NAV.map((item) => (
                            <Link
                                key={item.url}
                                href={item.url}
                                onClick={() => setMobileNavOpen(false)}
                                className="hover:bg-muted flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm"
                            >
                                <item.icon className="size-4" />
                                {item.title}
                            </Link>
                        ))}
                    </div>
                </SheetContent>
            </Sheet>

            <Sheet open={customizeOpen} onOpenChange={setCustomizeOpen}>
                <SheetContent side="right" className="w-80 sm:max-w-sm">
                    <SheetHeader>
                        <SheetTitle>Kustomisasi Tampilan</SheetTitle>
                        <SheetDescription>Pilih warna aksen dan mode tampilan.</SheetDescription>
                    </SheetHeader>
                    <div className="mt-6 space-y-6 px-4">
                        <div className="space-y-2.5">
                            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Color Preset</p>
                            <div className="grid grid-cols-1 gap-2">
                                {PRESETS.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => updatePreset(item.id)}
                                        className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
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
                            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Appearance</p>
                            <div className="grid grid-cols-3 gap-2">
                                {APPEARANCES.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => updateAppearance(item.id)}
                                        className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs transition-colors ${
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
