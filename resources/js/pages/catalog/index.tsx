import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { MOVARA_EASE } from '@/components/motion-primitives';
import { EmptyState, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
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
    MapPin,
    RotateCcw,
    Search,
    SlidersHorizontal,
    Sparkles,
    Users,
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
    const [detailVehicle, setDetailVehicle] = useState<CatalogVehicle | null>(null);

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
    const hasActiveFilters =
        search.trim() !== '' || branchFilter !== 'all' || categoryFilter !== 'all' || transmissionFilter !== 'all' || onlyAvailable;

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

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Katalog Armada — MOVARA" />

            <div className="flex flex-col">
                {/* FULL-BLEED EDITORIAL CATALOG HEADER */}
                <section className="relative overflow-hidden bg-neutral-950 text-neutral-50">
                    <img
                        src="/images/movara/hero-showroom.jpg"
                        alt="Katalog Armada MOVARA"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-40"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neutral-950/92 via-neutral-950/75 to-neutral-950/70" />

                    <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-12">
                        <div className="max-w-2xl space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-0.5 text-xs font-medium text-white backdrop-blur-md">
                                    <Sparkles className="size-3.5 text-amber-400" />
                                    {availableCount} Unit Siap Jalan Hari Ini
                                </span>
                                {discountPct > 0 && (
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/20 px-3 py-0.5 text-xs font-medium text-emerald-200 backdrop-blur-md">
                                        <Award className="size-3.5" />
                                        Diskon {customerContext.membership_name} ({discountPct}%) otomatis diterapkan
                                    </span>
                                )}
                            </div>
                            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Katalog Armada MOVARA</h1>
                            <p className="text-sm text-neutral-300">
                                Bandingkan seluruh mobil dari berbagai cabang, atur durasi sewa, dan pesan langsung dengan harga transparan.
                            </p>
                        </div>

                        <div className="relative w-full lg:w-80">
                            <Search className="pointer-events-none absolute top-3 left-3.5 size-4 text-neutral-400" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari merek, model, atau cabang..."
                                className="h-10 rounded-xl border-white/20 bg-white/10 pl-10 text-sm text-white placeholder:text-neutral-300 backdrop-blur-md focus-visible:ring-white/40"
                            />
                        </div>
                    </div>
                </section>

                {/* 2-COLUMN MARKETPLACE LAYOUT */}
                <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:items-start lg:px-8">
                    {/* STICKY LEFT FILTER SIDEBAR */}
                    <aside className="w-full shrink-0 space-y-5 lg:sticky lg:top-20 lg:w-72">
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

                            <CardContent className="space-y-6 pt-5">
                                {/* Duration Simulator */}
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
                                            <Calendar className="size-3.5" />
                                            Simulasi Durasi Sewa
                                        </span>
                                        <span className="bg-muted rounded-md px-2 py-0.5 font-semibold tabular-nums">{days} Hari</span>
                                    </div>
                                    <input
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
                                    <div className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">Kategori</div>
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
                                    <div className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">Cabang</div>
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
                                    <div className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">Transmisi</div>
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
                            </CardContent>
                        </Card>
                    </aside>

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
                                                            <StatusBadge
                                                                status={v.status}
                                                                label={isAvailable ? 'Tersedia' : 'Sedang Disewa'}
                                                            />
                                                        </div>
                                                    </div>

                                                    <CardHeader className="pb-3">
                                                        <div className="mb-2">
                                                            <div className="text-muted-foreground text-xs">
                                                                {v.brand} • Tahun {v.year}
                                                            </div>
                                                            <CardTitle className="text-lg font-semibold tracking-tight">{v.model}</CardTitle>
                                                        </div>
                                                        <div className="text-muted-foreground grid grid-cols-2 gap-1.5 text-xs">
                                                            <span className="bg-muted/50 inline-flex items-center gap-1.5 rounded-lg px-2 py-1">
                                                                <MapPin className="size-3.5 shrink-0" />
                                                                <span className="truncate">{v.branch_name}</span>
                                                            </span>
                                                            <span className="bg-muted/50 inline-flex items-center gap-1.5 rounded-lg px-2 py-1">
                                                                <Users className="size-3.5 shrink-0" /> {v.seat_capacity} Kursi
                                                            </span>
                                                            <span className="bg-muted/50 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 capitalize">
                                                                <SlidersHorizontal className="size-3.5 shrink-0" /> {v.transmission}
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

                                                    <div className="grid grid-cols-2 gap-2">
                                                        <Button type="button" size="sm" variant="outline" onClick={() => setDetailVehicle(v)}>
                                                            Lihat Detail
                                                        </Button>
                                                        {isAvailable ? (
                                                            <Button asChild size="sm">
                                                                <Link href={`/reservations/create?vehicle_id=${v.id}&branch_id=${v.branch_id}`}>
                                                                    Pesan Mobil
                                                                    <ArrowRight className="size-3.5" />
                                                                </Link>
                                                            </Button>
                                                        ) : (
                                                            <Button size="sm" variant="secondary" disabled>
                                                                Tidak Tersedia
                                                            </Button>
                                                        )}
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

                {/* DETAIL VEHICLE MODAL */}
                <Dialog open={detailVehicle !== null} onOpenChange={(o) => !o && setDetailVehicle(null)}>
                    <DialogContent className="overflow-hidden p-0 sm:max-w-lg">
                        {detailVehicle &&
                            (() => {
                                const est = calcEstimate(detailVehicle.daily_rate);
                                return (
                                    <>
                                        <VehicleVisual
                                            categoryCode={detailVehicle.category_code}
                                            alt={`${detailVehicle.brand} ${detailVehicle.model}`}
                                            className="h-48 w-full border-b"
                                        />
                                        <div className="space-y-4 p-6">
                                            <DialogHeader>
                                                <div className="flex items-center gap-2">
                                                    <DialogTitle>
                                                        {detailVehicle.brand} {detailVehicle.model} ({detailVehicle.year})
                                                    </DialogTitle>
                                                    <StatusBadge
                                                        status={detailVehicle.status}
                                                        label={detailVehicle.status === 'available' ? 'Tersedia' : 'Sedang Disewa'}
                                                    />
                                                </div>
                                                <DialogDescription>
                                                    {detailVehicle.category_name} • {detailVehicle.branch_name} • Kode {detailVehicle.vehicle_code}
                                                </DialogDescription>
                                            </DialogHeader>

                                            <div className="space-y-4 text-sm">
                                                <div className="grid grid-cols-2 gap-3 rounded-xl border p-3.5 text-xs">
                                                    <div>
                                                        <span className="text-muted-foreground block">Transmisi</span>
                                                        <span className="font-medium capitalize">{detailVehicle.transmission}</span>
                                                    </div>
                                                    <div>
                                                        <span className="text-muted-foreground block">Kapasitas</span>
                                                        <span className="font-medium">{detailVehicle.seat_capacity} Penumpang</span>
                                                    </div>
                                                    <div>
                                                        <span className="text-muted-foreground block">Odometer</span>
                                                        <span className="font-medium tabular-nums">
                                                            {detailVehicle.odometer_km.toLocaleString('id-ID')} km
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-muted-foreground block">Kondisi Unit</span>
                                                        <span className="font-medium capitalize">{detailVehicle.condition.replace('_', ' ')}</span>
                                                    </div>
                                                </div>

                                                <div className="bg-muted/60 space-y-1.5 rounded-xl border p-4 text-xs">
                                                    <div className="flex justify-between">
                                                        <span className="text-muted-foreground">
                                                            Tarif {days} hari × Rp {detailVehicle.daily_rate.toLocaleString('id-ID')}
                                                        </span>
                                                        <span className="tabular-nums">Rp {est.subtotal.toLocaleString('id-ID')}</span>
                                                    </div>
                                                    {est.discount > 0 && (
                                                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                                            <span>
                                                                Diskon {customerContext.membership_name} ({discountPct}%)
                                                            </span>
                                                            <span className="tabular-nums">- Rp {est.discount.toLocaleString('id-ID')}</span>
                                                        </div>
                                                    )}
                                                    <div className="flex justify-between border-t pt-2 text-sm font-semibold">
                                                        <span>Estimasi Total</span>
                                                        <span className="tabular-nums">Rp {est.total.toLocaleString('id-ID')}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <DialogFooter>
                                                <Button type="button" variant="outline" onClick={() => setDetailVehicle(null)}>
                                                    Tutup
                                                </Button>
                                                {detailVehicle.status === 'available' && (
                                                    <Button asChild>
                                                        <Link
                                                            href={`/reservations/create?vehicle_id=${detailVehicle.id}&branch_id=${detailVehicle.branch_id}`}
                                                        >
                                                            Pesan Mobil Ini
                                                            <ArrowRight className="size-4" />
                                                        </Link>
                                                    </Button>
                                                )}
                                            </DialogFooter>
                                        </div>
                                    </>
                                );
                            })()}
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
