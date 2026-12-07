import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { MOVARA_EASE } from '@/components/motion-primitives';
import { EmptyState, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    ArrowRight,
    Award,
    Calendar,
    Car,
    CheckCircle2,
    Gauge,
    GitCompareArrows,
    MapPin,
    RotateCcw,
    Search,
    SlidersHorizontal,
    Sparkles,
    Star,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

interface CatalogVehicle {
    id: number;
    vehicle_code: string;
    plate_number: string;
    brand: string;
    model: string;
    year: number;
    type: string;
    transmission: string;
    seat_capacity: number;
    odometer_km: number;
    status: string;
    condition: string;
    daily_rate: number;
    category_id: number;
    category_name: string;
    category_code: string;
    branch_id: number;
    branch_name: string;
    branch_city: string | null;
    avg_rating?: number | null;
    review_count?: number;
}

interface BranchOption {
    id: number;
    name: string;
    city: string | null;
}

interface CategoryOption {
    id: number;
    code: string;
    name: string;
    base_daily_rate: string | number;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Beranda', href: '/dashboard' },
    { title: 'Katalog Armada', href: '/catalog' },
];

function formatTransmission(value?: string): string {
    const v = (value ?? '').toLowerCase();
    if (v === 'automatic') return 'Otomatis';
    if (v === 'manual') return 'Manual';
    return value || 'Otomatis';
}

export default function CatalogIndex({
    vehicles,
    branches,
    categories,
    customerContext,
}: {
    vehicles: CatalogVehicle[];
    branches: BranchOption[];
    categories: CategoryOption[];
    customerContext: {
        verification_status: string;
        membership_name: string;
        membership_discount: number;
    };
}) {
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const [search, setSearch] = useState(urlParams?.get('search') ?? '');
    const [branchFilter, setBranchFilter] = useState<string>(urlParams?.get('branch_id') ?? 'all');
    const [categoryFilter, setCategoryFilter] = useState<string>('all');
    const [transmissionFilter, setTransmissionFilter] = useState<string>('all');
    const [onlyAvailable, setOnlyAvailable] = useState(false);
    const [sortBy, setSortBy] = useState<'cheapest' | 'expensive' | 'newest'>('cheapest');
    const [days, setDays] = useState(Math.min(14, Math.max(1, Number(urlParams?.get('days') ?? 3) || 3)));
    const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
    const [compareIds, setCompareIds] = useState<number[]>([]);
    const [compareOpen, setCompareOpen] = useState(false);

    const toggleCompare = (id: number) => {
        setCompareIds((prev) => {
            if (prev.includes(id)) return prev.filter((item) => item !== id);
            if (prev.length >= 3) return prev;
            return [...prev, id];
        });
    };

    const comparedVehicles = useMemo(
        () => compareIds.map((id) => vehicles.find((v) => v.id === id)).filter((v): v is CatalogVehicle => Boolean(v)),
        [compareIds, vehicles],
    );

    const discountPct = customerContext.membership_discount || 0;

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return vehicles
            .filter((v) => !onlyAvailable || v.status === 'available')
            .filter((v) => branchFilter === 'all' || String(v.branch_id) === branchFilter)
            .filter((v) => categoryFilter === 'all' || String(v.category_id) === categoryFilter)
            .filter((v) => transmissionFilter === 'all' || v.transmission.toLowerCase() === transmissionFilter)
            .filter(
                (v) =>
                    !q ||
                    `${v.brand} ${v.model}`.toLowerCase().includes(q) ||
                    v.branch_name.toLowerCase().includes(q) ||
                    v.category_name.toLowerCase().includes(q),
            )
            .sort((a, b) => {
                if (sortBy === 'cheapest') return a.daily_rate - b.daily_rate;
                if (sortBy === 'expensive') return b.daily_rate - a.daily_rate;
                return b.year - a.year;
            });
    }, [vehicles, search, branchFilter, categoryFilter, transmissionFilter, onlyAvailable, sortBy]);

    const availableCount = vehicles.filter((v) => v.status === 'available').length;
    const activeFilterCount = [
        branchFilter !== 'all',
        categoryFilter !== 'all',
        transmissionFilter !== 'all',
        onlyAvailable,
    ].filter(Boolean).length;
    const hasActiveFilters = search.trim() !== '' || activeFilterCount > 0;

    const calcEstimate = (rate: number) => {
        const subtotal = rate * days;
        const discount = Math.round(subtotal * (discountPct / 100));
        return { subtotal, discount, total: subtotal - discount };
    };

    const resetFilters = () => {
        setSearch('');
        setBranchFilter('all');
        setCategoryFilter('all');
        setTransmissionFilter('all');
        setOnlyAvailable(false);
    };

    const filterControls = (
        <div className="space-y-6">
            {/* Duration Simulator */}
            <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                    <label htmlFor="catalog-days-slider" className="text-muted-foreground flex items-center gap-1.5 font-medium">
                        <Calendar className="size-3.5" />
                        Simulasi Durasi Sewa
                    </label>
                    <span className="bg-muted rounded-md px-2 py-0.5 font-semibold tabular-nums">{days} Hari</span>
                </div>
                <input
                    id="catalog-days-slider"
                    aria-label="Simulasi durasi sewa dalam hari"
                    type="range"
                    min={1}
                    max={14}
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="accent-primary w-full cursor-pointer"
                />
                <div className="flex justify-between gap-1">
                    {[1, 3, 5, 7, 14].map((d) => (
                        <button
                            key={d}
                            type="button"
                            onClick={() => setDays(d)}
                            className={`flex-1 rounded-lg py-1 text-[11px] transition-colors ${
                                days === d
                                    ? 'bg-primary text-primary-foreground font-medium'
                                    : 'bg-muted text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            {d}h
                        </button>
                    ))}
                </div>
            </div>

            {/* Availability Toggle */}
            <div className="border-t pt-4">
                <button
                    type="button"
                    onClick={() => setOnlyAvailable((prev) => !prev)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors ${
                        onlyAvailable
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'border-border text-muted-foreground hover:bg-muted'
                    }`}
                >
                    <span className="inline-flex items-center gap-2">
                        <CheckCircle2 className="size-4" />
                        Hanya Unit Tersedia
                    </span>
                    <span className="text-[11px]">{onlyAvailable ? 'Aktif' : 'Semua'}</span>
                </button>
            </div>

            {/* Category Filter */}
            <div className="space-y-2 border-t pt-4">
                <div className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Kategori</div>
                <div className="flex flex-col gap-1">
                    <button
                        type="button"
                        onClick={() => setCategoryFilter('all')}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                            categoryFilter === 'all'
                                ? 'bg-primary text-primary-foreground font-medium'
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                        }`}
                    >
                        <span>Semua Kategori</span>
                        <span className="tabular-nums opacity-80">{vehicles.length}</span>
                    </button>
                    {categories.map((cat) => {
                        const count = vehicles.filter((v) => v.category_id === cat.id).length;
                        return (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setCategoryFilter(String(cat.id))}
                                className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                                    categoryFilter === String(cat.id)
                                        ? 'bg-primary text-primary-foreground font-medium'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                }`}
                            >
                                <span>{cat.name}</span>
                                <span className="tabular-nums opacity-80">{count}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Branch Filter */}
            <div className="space-y-2 border-t pt-4">
                <div className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Cabang</div>
                <div className="flex flex-col gap-1">
                    <button
                        type="button"
                        onClick={() => setBranchFilter('all')}
                        className={`rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                            branchFilter === 'all'
                                ? 'bg-muted text-foreground font-medium'
                                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                        }`}
                    >
                        Semua Cabang
                    </button>
                    {branches.map((b) => (
                        <button
                            key={b.id}
                            type="button"
                            onClick={() => setBranchFilter(String(b.id))}
                            className={`rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                                branchFilter === String(b.id)
                                    ? 'bg-muted text-foreground font-medium'
                                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                            }`}
                        >
                            {b.name}
                        </button>
                    ))}
                </div>
            </div>

            {/* Transmission Filter */}
            <div className="space-y-2 border-t pt-4">
                <div className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Transmisi</div>
                <div className="grid grid-cols-3 gap-1.5">
                    {[
                        { id: 'all', label: 'Semua' },
                        { id: 'automatic', label: 'Otomatis' },
                        { id: 'manual', label: 'Manual' },
                    ].map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTransmissionFilter(t.id)}
                            className={`rounded-lg border py-1.5 text-xs transition-colors ${
                                transmissionFilter === t.id
                                    ? 'border-primary bg-muted font-medium'
                                    : 'border-border text-muted-foreground hover:bg-muted/60'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Katalog Armada — MOVARA" />

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
                {/* CLEAN EDITORIAL CATALOG HEADER (distinct from Dashboard hero) */}
                <div className="border-border flex flex-col gap-5 border-b pb-6 lg:flex-row lg:items-end lg:justify-between">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="bg-primary/10 text-primary inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-medium">
                                <Sparkles className="size-3.5" />
                                {availableCount} Unit Siap Jalan Hari Ini
                            </span>
                            {discountPct > 0 && (
                                <span className="border-emerald-500/30 bg-emerald-500/10 inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                    <Award className="size-3.5" />
                                    Diskon {customerContext.membership_name} ({discountPct}%) otomatis diterapkan
                                </span>
                            )}
                        </div>
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Katalog Armada MOVARA</h1>
                        <p className="text-muted-foreground max-w-2xl text-sm">
                            Bandingkan seluruh mobil dari berbagai cabang, atur durasi sewa, dan pilih unit terbaik untuk perjalanan Anda.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="relative flex-1 lg:w-80">
                            <Search className="text-muted-foreground pointer-events-none absolute top-3 left-3.5 size-4" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari merek, model, atau cabang..."
                                aria-label="Cari merek, model, atau cabang"
                                className="h-10 rounded-xl pl-10 text-sm"
                            />
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            className="h-10 shrink-0 rounded-xl lg:hidden"
                            onClick={() => setMobileFilterOpen(true)}
                        >
                            <SlidersHorizontal className="size-4" />
                            Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                        </Button>
                    </div>
                </div>

                {/* 2-COLUMN MARKETPLACE LAYOUT */}
                <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
                    {/* DESKTOP STICKY LEFT FILTER SIDEBAR */}
                    <aside className="hidden w-72 shrink-0 lg:sticky lg:top-24 lg:block">
                        <Card className="rounded-2xl border">
                            <CardHeader className="flex flex-row items-center justify-between border-b pb-3.5">
                                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                                    <SlidersHorizontal className="size-4" />
                                    Filter Armada
                                </CardTitle>
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={resetFilters}
                                        className="text-primary inline-flex items-center gap-1 text-xs font-medium hover:underline"
                                    >
                                        <RotateCcw className="size-3" />
                                        Reset
                                    </button>
                                )}
                            </CardHeader>
                            <CardContent className="pt-5">{filterControls}</CardContent>
                        </Card>
                    </aside>

                    {/* MOBILE FILTER DRAWER */}
                    <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
                        <SheetContent side="left" className="w-80 overflow-y-auto">
                            <SheetHeader>
                                <SheetTitle>Filter Armada</SheetTitle>
                                <SheetDescription>Sesuaikan durasi, kategori, cabang, dan transmisi.</SheetDescription>
                            </SheetHeader>
                            <div className="mt-5 px-4 pb-6">
                                {filterControls}
                                <div className="mt-6 flex gap-2 border-t pt-4">
                                    {hasActiveFilters && (
                                        <Button type="button" variant="outline" className="flex-1 rounded-xl" onClick={resetFilters}>
                                            Reset
                                        </Button>
                                    )}
                                    <Button type="button" className="flex-1 rounded-xl" onClick={() => setMobileFilterOpen(false)}>
                                        Tampilkan ({filtered.length})
                                    </Button>
                                </div>
                            </div>
                        </SheetContent>
                    </Sheet>

                    {/* MAIN FLEET GRID */}
                    <div className="min-w-0 flex-1 space-y-5">
                        <div className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3">
                            <div className="text-xs">
                                Menampilkan <strong className="tabular-nums">{filtered.length}</strong> dari{' '}
                                <span className="tabular-nums">{vehicles.length}</span> armada
                                <span className="text-muted-foreground"> • Estimasi untuk {days} hari</span>
                            </div>

                            <div className="border-border bg-muted/40 inline-flex rounded-xl border p-1 text-xs">
                                {[
                                    { id: 'cheapest', label: 'Termurah' },
                                    { id: 'expensive', label: 'Tertinggi' },
                                    { id: 'newest', label: 'Terbaru' },
                                ].map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setSortBy(opt.id as 'cheapest' | 'expensive' | 'newest')}
                                        className={`rounded-lg px-3 py-1 transition-colors ${
                                            sortBy === opt.id ? 'bg-background font-medium shadow-xs' : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {filtered.length === 0 ? (
                            <Card className="rounded-2xl">
                                <EmptyState
                                    icon={Car}
                                    title="Tidak ada armada yang cocok"
                                    description="Coba ubah kata kunci atau reset filter kategori, cabang, dan transmisi di sebelah kiri."
                                    action={
                                        <Button size="sm" variant="outline" onClick={resetFilters}>
                                            Reset Semua Filter
                                        </Button>
                                    }
                                />
                            </Card>
                        ) : (
                            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                                {filtered.map((v, idx) => {
                                    const est = calcEstimate(v.daily_rate);
                                    const isAvailable = v.status === 'available';
                                    return (
                                        <motion.div
                                            key={v.id}
                                            layout
                                            initial={{ opacity: 0, y: 14 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.24), ease: MOVARA_EASE }}
                                            className="flex"
                                        >
                                            <Card className="interactive-card group flex w-full flex-col justify-between overflow-hidden rounded-2xl border">
                                                <div>
                                                    <Link href={`/catalog/${v.id}?days=${days}`} className="block">
                                                        <div className="relative">
                                                            <VehicleVisual
                                                                categoryCode={v.category_code}
                                                                alt={`${v.brand} ${v.model}`}
                                                                className="h-48 w-full border-b"
                                                            />
                                                            <span className="bg-background/90 border-border absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-md">
                                                                {v.category_name}
                                                            </span>
                                                            <div className="absolute top-3 right-3">
                                                                <StatusBadge status={v.status} />
                                                            </div>
                                                        </div>
                                                    </Link>

                                                    <CardHeader className="pb-3">
                                                        <div className="mb-2 flex items-start justify-between gap-2">
                                                            <Link href={`/catalog/${v.id}?days=${days}`} className="block hover:opacity-80">
                                                                <div className="text-muted-foreground text-xs">
                                                                    {v.brand} • Tahun {v.year}
                                                                </div>
                                                                <CardTitle className="text-lg font-semibold tracking-tight">{v.model}</CardTitle>
                                                            </Link>
                                                            {v.avg_rating && (
                                                                <span className="bg-amber-500/10 border-amber-500/25 inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                                                                    <Star className="size-3 fill-amber-400 text-amber-400" />
                                                                    {v.avg_rating.toFixed(1)}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-muted-foreground grid grid-cols-2 gap-1.5 text-xs">
                                                            <span className="bg-muted/50 inline-flex items-center gap-1.5 rounded-lg px-2 py-1">
                                                                <MapPin className="size-3.5 shrink-0" />
                                                                <span className="truncate">{v.branch_name}</span>
                                                            </span>
                                                            <span className="bg-muted/50 inline-flex items-center gap-1.5 rounded-lg px-2 py-1">
                                                                <Users className="size-3.5 shrink-0" /> {v.seat_capacity} Kursi
                                                            </span>
                                                            <span className="bg-muted/50 inline-flex items-center gap-1.5 rounded-lg px-2 py-1">
                                                                <SlidersHorizontal className="size-3.5 shrink-0" /> {formatTransmission(v.transmission)}
                                                            </span>
                                                            <span className="bg-muted/50 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 tabular-nums">
                                                                <Gauge className="size-3.5 shrink-0" /> {v.odometer_km.toLocaleString('id-ID')} km
                                                            </span>
                                                        </div>
                                                    </CardHeader>
                                                </div>

                                                <CardContent className="space-y-3 border-t pt-4">
                                                    <div className="flex items-end justify-between">
                                                        <div>
                                                            <div className="text-muted-foreground text-[11px]">Tarif harian</div>
                                                            <div className="text-lg font-semibold tracking-tight tabular-nums">
                                                                Rp {v.daily_rate.toLocaleString('id-ID')}
                                                            </div>
                                                        </div>
                                                        <div className="text-right">
                                                            <div className="text-muted-foreground text-[11px]">Estimasi {days} hari</div>
                                                            <div className="text-sm font-semibold tabular-nums">
                                                                Rp {est.total.toLocaleString('id-ID')}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col gap-2 pt-1">
                                                        {isAvailable ? (
                                                            <Button asChild size="sm" className="h-10 w-full rounded-xl font-medium">
                                                                <Link href={`/catalog/${v.id}?days=${days}`}>
                                                                    Pilih &amp; Pesan
                                                                    <ArrowRight className="size-3.5" />
                                                                </Link>
                                                            </Button>
                                                        ) : (
                                                            <Button asChild size="sm" variant="outline" className="h-10 w-full rounded-xl">
                                                                <Link href={`/catalog/${v.id}?days=${days}`}>Lihat Detail</Link>
                                                            </Button>
                                                        )}
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant={compareIds.includes(v.id) ? 'secondary' : 'outline'}
                                                            className="h-9 w-full rounded-xl text-xs"
                                                            onClick={() => toggleCompare(v.id)}
                                                            disabled={!compareIds.includes(v.id) && compareIds.length >= 3}
                                                            title="Bandingkan mobil (maks. 3 unit)"
                                                        >
                                                            <GitCompareArrows className="size-3.5" />
                                                            <span>
                                                                {compareIds.includes(v.id) ? 'Dipilih untuk Dibandingkan' : 'Bandingkan Unit'}
                                                            </span>
                                                        </Button>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {comparedVehicles.length > 0 && (
                <div className="border-border bg-background/95 fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2.5 rounded-2xl border p-3 shadow-xl backdrop-blur-md md:inset-x-4 md:bottom-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold">Bandingkan ({comparedVehicles.length}/3):</span>
                        {comparedVehicles.map((cv) => (
                            <span key={cv.id} className="bg-muted inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium">
                                {cv.brand} {cv.model}
                                <button
                                    type="button"
                                    onClick={() => toggleCompare(cv.id)}
                                    className="text-muted-foreground hover:text-foreground ml-0.5"
                                    aria-label={`Hapus ${cv.model} dari perbandingan`}
                                >
                                    <X className="size-3" />
                                </button>
                            </span>
                        ))}
                    </div>
                    <div className="flex items-center gap-2">
                        <Button type="button" size="sm" variant="ghost" className="rounded-xl" onClick={() => setCompareIds([])}>
                            Bersihkan
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            className="rounded-xl"
                            disabled={comparedVehicles.length < 2}
                            onClick={() => setCompareOpen(true)}
                        >
                            <GitCompareArrows className="size-3.5" />
                            Lihat Perbandingan
                        </Button>
                    </div>
                </div>
            )}

            <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
                <DialogContent className="max-w-4xl rounded-2xl">
                    <DialogHeader>
                        <DialogTitle>Perbandingan Armada Pilihan</DialogTitle>
                        <DialogDescription>Bandingkan spesifikasi dan estimasi sewa {days} hari secara berdampingan.</DialogDescription>
                    </DialogHeader>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[540px] border-collapse text-xs">
                            <thead>
                                <tr className="border-b text-left">
                                    <th className="text-muted-foreground py-2.5 pr-3 font-medium">Spesifikasi</th>
                                    {comparedVehicles.map((cv) => (
                                        <th key={cv.id} className="px-3 py-2.5">
                                            <div className="text-muted-foreground text-[11px] font-normal">
                                                {cv.brand} • {cv.year}
                                            </div>
                                            <div className="text-sm font-semibold">{cv.model}</div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                <tr>
                                    <td className="text-muted-foreground py-2.5 pr-3">Tarif Harian</td>
                                    {comparedVehicles.map((cv) => (
                                        <td key={cv.id} className="px-3 py-2.5 font-semibold tabular-nums">
                                            Rp {cv.daily_rate.toLocaleString('id-ID')} /hari
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <td className="text-muted-foreground py-2.5 pr-3">Estimasi {days} Hari</td>
                                    {comparedVehicles.map((cv) => (
                                        <td key={cv.id} className="px-3 py-2.5 font-semibold tabular-nums">
                                            Rp {calcEstimate(cv.daily_rate).total.toLocaleString('id-ID')}
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <td className="text-muted-foreground py-2.5 pr-3">Kategori</td>
                                    {comparedVehicles.map((cv) => (
                                        <td key={cv.id} className="px-3 py-2.5">
                                            {cv.category_name}
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <td className="text-muted-foreground py-2.5 pr-3">Transmisi &amp; Kursi</td>
                                    {comparedVehicles.map((cv) => (
                                        <td key={cv.id} className="px-3 py-2.5">
                                            {formatTransmission(cv.transmission)} • {cv.seat_capacity} Kursi
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <td className="text-muted-foreground py-2.5 pr-3">Cabang</td>
                                    {comparedVehicles.map((cv) => (
                                        <td key={cv.id} className="px-3 py-2.5">
                                            {cv.branch_name}
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <td className="text-muted-foreground py-2.5 pr-3">Status</td>
                                    {comparedVehicles.map((cv) => (
                                        <td key={cv.id} className="px-3 py-2.5">
                                            <StatusBadge status={cv.status} />
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <td className="py-3 pr-3" />
                                    {comparedVehicles.map((cv) => (
                                        <td key={cv.id} className="px-3 py-3">
                                            <Button asChild size="sm" className="w-full rounded-xl">
                                                <Link href={`/catalog/${cv.id}?days=${days}`}>Pilih Unit Ini</Link>
                                            </Button>
                                        </td>
                                    ))}
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
