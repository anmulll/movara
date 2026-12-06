import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { MOVARA_EASE } from '@/components/motion-primitives';
import { EmptyState, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { ArrowRight, Award, Calendar, Car, CheckCircle2, Gauge, MapPin, Search, SlidersHorizontal, Sparkles, Users } from 'lucide-react';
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
    color: string;
    odometer_km: number;
    status: string;
    condition: string;
    branch_id: number;
    branch_name: string;
    branch_code: string;
    category_id: number;
    category_code: string;
    category_name: string;
    daily_rate: number;
}

interface BranchOption {
    id: number;
    code: string;
    name: string;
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

function categoryGradient(code: string): string {
    const c = code.toUpperCase();
    if (c === 'SUV') return 'from-amber-500/15 via-orange-500/10 to-transparent';
    if (c === 'CITY') return 'from-sky-500/15 via-indigo-500/10 to-transparent';
    return 'from-emerald-500/15 via-teal-500/10 to-transparent';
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
            <div className="animate-fade-up flex flex-col gap-6 px-4 py-6 sm:px-6 md:py-8">
                <section className="border-border relative overflow-hidden rounded-3xl border bg-neutral-950 p-6 text-neutral-50 shadow-lg sm:p-8">
                    <img
                        src="/images/movara/hero-showroom.jpg"
                        alt="Katalog Armada MOVARA"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-40"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neutral-950/90 via-neutral-950/70 to-neutral-950/75" />
                    <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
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
                            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Katalog Armada MOVARA</h1>
                            <p className="text-sm text-neutral-300">
                                Pilih mobil impian Anda dari seluruh cabang aktif. Atur durasi sewa di samping untuk melihat estimasi biaya secara langsung.
                            </p>
                        </div>

                        <div className="bg-card/95 text-card-foreground border-border w-full rounded-2xl border p-4 shadow-lg backdrop-blur-md lg:w-72">
                            <div className="flex items-center justify-between text-xs">
                                <span className="text-muted-foreground flex items-center gap-1.5">
                                    <Calendar className="size-3.5" />
                                    Simulasi Durasi Sewa
                                </span>
                                <span className="font-semibold tabular-nums">{days} Hari</span>
                            </div>
                            <input
                                type="range"
                                min={1}
                                max={14}
                                value={days}
                                onChange={(e) => setDays(Number(e.target.value))}
                                className="accent-primary mt-2.5 w-full cursor-pointer"
                            />
                            <div className="mt-1.5 flex justify-between gap-1">
                                {[1, 3, 5, 7, 14].map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => setDays(d)}
                                        className={`rounded-md px-2 py-0.5 text-[11px] transition-colors ${
                                            days === d ? 'bg-primary text-primary-foreground font-medium' : 'bg-muted text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        {d}h
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                <Card>
                    <CardContent className="space-y-4 pt-5">
                        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                            <div className="relative flex-1 md:max-w-sm">
                                <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari merek, model, atau cabang..."
                                    className="pl-9"
                                />
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setOnlyAvailable((prev) => !prev)}
                                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                        onlyAvailable
                                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                            : 'border-border text-muted-foreground hover:bg-muted'
                                    }`}
                                >
                                    <CheckCircle2 className="size-3.5" />
                                    Hanya Tersedia
                                </button>

                                <div className="border-border inline-flex rounded-lg border p-0.5 text-xs">
                                    {[
                                        { id: 'cheapest', label: 'Termurah' },
                                        { id: 'expensive', label: 'Tertinggi' },
                                        { id: 'newest', label: 'Terbaru' },
                                    ].map((opt) => (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => setSortBy(opt.id as 'cheapest' | 'expensive' | 'newest')}
                                            className={`rounded-md px-2.5 py-1 transition-colors ${
                                                sortBy === opt.id ? 'bg-muted font-medium' : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                            <span className="text-muted-foreground inline-flex items-center gap-1 text-xs font-medium">
                                <SlidersHorizontal className="size-3.5" /> Filter:
                            </span>

                            <div className="flex flex-wrap gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setCategoryFilter('all')}
                                    className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                                        categoryFilter === 'all' ? 'border-primary bg-primary text-primary-foreground font-medium' : 'border-border hover:bg-muted'
                                    }`}
                                >
                                    Semua Kategori
                                </button>
                                {categories.map((cat) => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => setCategoryFilter(String(cat.id))}
                                        className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                                            categoryFilter === String(cat.id)
                                                ? 'border-primary bg-primary text-primary-foreground font-medium'
                                                : 'border-border hover:bg-muted'
                                        }`}
                                    >
                                        {cat.name}
                                    </button>
                                ))}
                            </div>

                            <div className="bg-border mx-1 hidden h-4 w-px sm:block" />

                            <div className="flex flex-wrap gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setBranchFilter('all')}
                                    className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                                        branchFilter === 'all' ? 'border-primary bg-muted font-medium' : 'border-border text-muted-foreground hover:bg-muted'
                                    }`}
                                >
                                    Semua Cabang
                                </button>
                                {branches.map((b) => (
                                    <button
                                        key={b.id}
                                        type="button"
                                        onClick={() => setBranchFilter(String(b.id))}
                                        className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                                            branchFilter === String(b.id)
                                                ? 'border-primary bg-muted font-medium'
                                                : 'border-border text-muted-foreground hover:bg-muted'
                                        }`}
                                    >
                                        {b.name}
                                    </button>
                                ))}
                            </div>

                            <div className="bg-border mx-1 hidden h-4 w-px sm:block" />

                            <div className="flex flex-wrap gap-1.5">
                                {[
                                    { id: 'all', label: 'Semua Transmisi' },
                                    { id: 'automatic', label: 'Automatic' },
                                    { id: 'manual', label: 'Manual' },
                                ].map((t) => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => setTransmissionFilter(t.id)}
                                        className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                                            transmissionFilter === t.id
                                                ? 'border-primary bg-muted font-medium'
                                                : 'border-border text-muted-foreground hover:bg-muted'
                                        }`}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {filtered.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={Car}
                            title="Tidak ada armada yang cocok"
                            description="Coba ubah kata kunci atau reset filter kategori, cabang, dan transmisi."
                            action={
                                <Button size="sm" variant="outline" onClick={resetFilters}>
                                    Reset Semua Filter
                                </Button>
                            }
                        />
                    </Card>
                ) : (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
                                    <Card className="interactive-card group flex w-full flex-col justify-between overflow-hidden rounded-2xl">
                                        <div>
                                            <div className="relative">
                                                <VehicleVisual categoryCode={v.category_code} alt={`${v.brand} ${v.model}`} className="h-48 w-full border-b" />
                                                <span className="bg-background/90 border-border absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm">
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
                                                    <div className="text-muted-foreground text-xs">{v.brand} • Tahun {v.year}</div>
                                                    <CardTitle className="text-lg font-semibold tracking-tight">{v.model}</CardTitle>
                                                </div>
                                                <div className="text-muted-foreground grid grid-cols-2 gap-2 text-xs">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <MapPin className="size-3.5" /> {v.branch_name}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <Users className="size-3.5" /> {v.seat_capacity} Kursi
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5 capitalize">
                                                        <SlidersHorizontal className="size-3.5" /> {v.transmission}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                                                        <Gauge className="size-3.5" /> {v.odometer_km.toLocaleString('id-ID')} km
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

                <Dialog open={detailVehicle !== null} onOpenChange={(o) => !o && setDetailVehicle(null)}>
                    <DialogContent className="sm:max-w-lg">
                        {detailVehicle && (() => {
                            const est = calcEstimate(detailVehicle.daily_rate);
                            return (
                                <>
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
                                                <span className="font-medium tabular-nums">{detailVehicle.odometer_km.toLocaleString('id-ID')} km</span>
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground block">Kondisi Unit</span>
                                                <span className="font-medium capitalize">{detailVehicle.condition.replace('_', ' ')}</span>
                                            </div>
                                        </div>

                                        <div className="bg-muted/60 space-y-1.5 rounded-xl border p-4 text-xs">
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">
                                                    Tarif {days} hari × IDR {detailVehicle.daily_rate.toLocaleString('id-ID')}
                                                </span>
                                                <span className="tabular-nums">IDR {est.subtotal.toLocaleString('id-ID')}</span>
                                            </div>
                                            {est.discount > 0 && (
                                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                                    <span>Diskon {customerContext.membership_name} ({discountPct}%)</span>
                                                    <span className="tabular-nums">- IDR {est.discount.toLocaleString('id-ID')}</span>
                                                </div>
                                            )}
                                            <div className="flex justify-between border-t pt-2 text-sm font-semibold">
                                                <span>Estimasi Total</span>
                                                <span className="tabular-nums">IDR {est.total.toLocaleString('id-ID')}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <DialogFooter>
                                        <Button type="button" variant="outline" onClick={() => setDetailVehicle(null)}>
                                            Tutup
                                        </Button>
                                        {detailVehicle.status === 'available' && (
                                            <Button asChild>
                                                <Link href={`/reservations/create?vehicle_id=${detailVehicle.id}&branch_id=${detailVehicle.branch_id}`}>
                                                    Pesan Mobil Ini
                                                    <ArrowRight className="size-4" />
                                                </Link>
                                            </Button>
                                        )}
                                    </DialogFooter>
                                </>
                            );
                        })()}
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
