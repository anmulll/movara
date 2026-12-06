import { Breadcrumbs } from '@/components/breadcrumbs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type Appearance, type ColorPreset, useAppearance } from '@/hooks/use-appearance';
import { buildNavGroups } from '@/lib/navigation';
import { type BreadcrumbItem as BreadcrumbItemType, type SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { Bell, Monitor, Moon, Search, SlidersHorizontal, Sun } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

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

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: BreadcrumbItemType[] }) {
    const page = usePage<SharedData & { unreadNotificationsCount?: number }>();
    const { auth } = page.props;
    const unreadCount = Number(page.props.unreadNotificationsCount ?? 0);
    const { appearance, updateAppearance, preset, updatePreset } = useAppearance();
    const [searchOpen, setSearchOpen] = useState(false);
    const [customizeOpen, setCustomizeOpen] = useState(false);
    const [query, setQuery] = useState('');

    const navGroups = useMemo(() => buildNavGroups(auth.permissions ?? []), [auth.permissions]);

    const filteredItems = useMemo(() => {
        const q = query.trim().toLowerCase();
        return navGroups.flatMap((group) =>
            group.items
                .filter((item) => !q || item.title.toLowerCase().includes(q) || group.title.toLowerCase().includes(q))
                .map((item) => ({ ...item, group: group.title })),
        );
    }, [navGroups, query]);

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setSearchOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const isDarkActive =
        appearance === 'dark' || (appearance === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const toggleThemeQuick = () => {
        updateAppearance(isDarkActive ? 'light' : 'dark');
    };

    const navigateTo = (url: string) => {
        setSearchOpen(false);
        setQuery('');
        router.visit(url);
    };

    return (
        <>
            <header className="border-border bg-background/85 sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b px-4 backdrop-blur-md transition-[width,height] ease-linear md:px-6">
                <div className="flex min-w-0 items-center gap-2">
                    <SidebarTrigger className="-ml-1" />
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>

                <div className="flex items-center gap-1.5">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSearchOpen(true)}
                        className="text-muted-foreground h-8 gap-2 px-2.5 text-xs"
                    >
                        <Search className="size-3.5" />
                        <span className="hidden sm:inline">Cari menu...</span>
                        <kbd className="border-border bg-muted hidden rounded border px-1.5 py-0.5 text-[10px] font-medium sm:inline">
                            Ctrl K
                        </kbd>
                    </Button>

                    <div className="bg-border mx-1 h-4 w-px" />

                    <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        aria-label={unreadCount > 0 ? `Notifikasi (${unreadCount} belum dibaca)` : 'Notifikasi'}
                        title="Notifikasi"
                        className="relative size-8"
                    >
                        <Link href="/notifications">
                            <Bell className="size-4" />
                            {unreadCount > 0 && (
                                <span className="bg-primary text-primary-foreground absolute top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none tabular-nums">
                                    {unreadCount > 99 ? '99+' : unreadCount}
                                </span>
                            )}
                        </Link>
                    </Button>

                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={toggleThemeQuick}
                        aria-label="Ganti tema"
                        title="Ganti mode terang atau gelap"
                        className="size-8"
                    >
                        {isDarkActive ? <Sun className="size-4" /> : <Moon className="size-4" />}
                    </Button>

                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setCustomizeOpen(true)}
                        aria-label="Ubah tampilan"
                        title="Tema & Warna"
                        className="size-8"
                    >
                        <SlidersHorizontal className="size-4" />
                    </Button>
                </div>
            </header>

            <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Cari Menu MOVARA</DialogTitle>
                        <DialogDescription>Pindah cepat ke halaman sesuai hak akses Anda.</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3">
                        <Input
                            autoFocus
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Ketik nama menu (mis. Reservasi, GPS, Laporan)..."
                        />
                        <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
                            {filteredItems.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">Menu tidak ditemukan.</p>
                            ) : (
                                filteredItems.map((item) => (
                                    <button
                                        key={item.url}
                                        type="button"
                                        onClick={() => navigateTo(item.url)}
                                        className="hover:bg-muted flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors"
                                    >
                                        <span className="flex items-center gap-2.5 font-medium">
                                            {item.icon && <item.icon className="text-muted-foreground size-4" />}
                                            {item.title}
                                        </span>
                                        <span className="text-muted-foreground text-xs">{item.group}</span>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            <Sheet open={customizeOpen} onOpenChange={setCustomizeOpen}>
                <SheetContent side="right" className="w-80 sm:max-w-sm">
                    <SheetHeader>
                        <SheetTitle>Tema &amp; Warna</SheetTitle>
                        <SheetDescription>Pilih warna aksen dan mode tampilan yang paling nyaman untuk Anda.</SheetDescription>
                    </SheetHeader>

                    <div className="mt-6 space-y-6 px-4">
                        <div className="space-y-2.5">
                            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Pilihan Warna</p>
                            <div className="grid grid-cols-1 gap-2">
                                {PRESETS.map((item) => {
                                    const active = preset === item.id;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => updatePreset(item.id)}
                                            className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                                                active ? 'border-primary bg-muted font-medium' : 'border-border hover:bg-muted/60'
                                            }`}
                                        >
                                            <span className={`size-4 rounded-full ${item.swatch}`} />
                                            <span>{item.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Mode Tampilan</p>
                            <div className="grid grid-cols-3 gap-2">
                                {APPEARANCES.map((item) => {
                                    const active = appearance === item.id;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => updateAppearance(item.id)}
                                            className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs transition-colors ${
                                                active ? 'border-primary bg-muted font-medium' : 'border-border hover:bg-muted/60'
                                            }`}
                                        >
                                            <item.icon className="size-4" />
                                            <span>{item.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </SheetContent>
            </Sheet>
        </>
    );
}
