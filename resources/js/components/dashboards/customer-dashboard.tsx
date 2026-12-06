import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { FadeInUp, MOVARA_EASE, StaggerContainer, StaggerItem } from '@/components/motion-primitives';
import { StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Link, router } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    ArrowRight,
    Award,
    Calendar,
    CalendarRange,
    Car,
    CreditCard,
    MapPin,
    Search,
    ShieldCheck,
    Sparkles,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

export interface CustomerDashboardData {
    verification_status: string;
    membership_name: string;
    membership_discount: number | string;
    kpis?: {
        active_reservations?: number;
        unpaid_invoices?: number;
        available_vehicles?: number;
    };
    available_vehicles: {
        id: number;
        vehicle_code: string;
        brand: string;
        model: string;
        year: number;
        category_name: string;
        branch_id: number | null;
        branch_name: string;
        daily_rate: number;
        seat_capacity: number;
        transmission: string;
    }[];
    recent_reservations: {
        id: number;
        booking_code: string;
        vehicle_label: string;
        branch_name: string;
        status: string;
        start_at: string | null;
        end_at: string | null;
    }[];
    unpaid_invoices: {
        id: number;
        invoice_number: string;
        total_amount: string;
        currency: string;
        due_at: string | null;
    }[];
}

function guessCategoryCode(name: string): string {
    const n = name.toUpperCase();
    if (n.includes('SUV')) return 'SUV';
    if (n.includes('CITY') || n.includes('HATCH')) return 'CITY';
    return 'MPV';
}

function formatTransmission(value?: string): string {
    const v = (value ?? '').toLowerCase();
    if (v === 'automatic') return 'Otomatis';
    if (v === 'manual') return 'Manual';
    return value || 'Otomatis';
}

export function CustomerDashboard({ userName, data }: { userName: string; data: CustomerDashboardData }) {
    const [searchText, setSearchText] = useState('');
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [tripDays, setTripDays] = useState(3);
    const [activeCategory, setActiveCategory] = useState<'ALL' | 'CITY' | 'MPV' | 'SUV'>('ALL');

    const availableVehicles = data.available_vehicles ?? [];
    const recentReservations = data.recent_reservations ?? [];
    const unpaidInvoices = data.unpaid_invoices ?? [];
    const availableCount = data.kpis?.available_vehicles ?? availableVehicles.length;
    const activeReservationsCount =
        data.kpis?.active_reservations ??
        recentReservations.filter((r) => !['cancelled', 'completed', 'expired'].includes(String(r.status).toLowerCase())).length;

    const branchOptions = useMemo(() => {
        const map = new Map<string, string>();
        availableVehicles.forEach((v) => {
            if (v.branch_id && v.branch_name) {
                map.set(String(v.branch_id), v.branch_name);
            }
        });
        return Array.from(map.entries());
    }, [availableVehicles]);

    const filteredVehicles = useMemo(() => {
        if (activeCategory === 'ALL') return availableVehicles;
        return availableVehicles.filter((v) => guessCategoryCode(v.category_name) === activeCategory);
    }, [availableVehicles, activeCategory]);

    const handleExploreSearch = (e: React.FormEvent) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (searchText.trim()) params.set('search', searchText.trim());
        if (selectedBranch !== 'all') params.set('branch_id', selectedBranch);
        params.set('days', String(tripDays));
        router.visit(`/catalog?${params.toString()}`);
    };

    return (
        <div className="flex flex-col">
            {/* FULL-BLEED EDITORIAL SHOWROOM HERO */}
            <section className="relative flex min-h-[380px] w-full items-center overflow-hidden bg-neutral-950 text-neutral-50 lg:min-h-[430px]">
                <motion.img
                    src="/images/movara/hero-showroom.jpg"
                    alt="Showroom Armada MOVARA"
                    initial={{ opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 0.55, scale: 1 }}
                    transition={{ duration: 0.9, ease: MOVARA_EASE }}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neutral-950/92 via-neutral-950/70 to-neutral-950/45" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-transparent" />

                <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-14 pb-20 sm:px-6 lg:px-8">
                    <StaggerContainer inView={false} staggerDelay={0.08} className="max-w-2xl space-y-4">
                        <StaggerItem y={12}>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                                    <Sparkles className="size-3.5 text-amber-400" />
                                    Halo, {userName}
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                                    <Award className="size-3.5 text-amber-400" />
                                    Member {data.membership_name} ({data.membership_discount}% diskon)
                                </span>
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md ${
                                        data.verification_status === 'verified'
                                            ? 'border-emerald-400/35 bg-emerald-500/20 text-emerald-200'
                                            : 'border-amber-400/35 bg-amber-500/20 text-amber-200'
                                    }`}
                                >
                                    <span className="size-1.5 rounded-full bg-current" />
                                    {data.verification_status === 'verified' ? 'Identitas Terverifikasi' : 'Belum Terverifikasi'}
                                </span>
                            </div>
                        </StaggerItem>

                        <StaggerItem y={16}>
                            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl lg:leading-[1.08]">
                                Mau Berangkat ke Mana Hari Ini?
                            </h1>
                        </StaggerItem>

                        <StaggerItem y={14}>
                            <p className="max-w-xl text-sm leading-relaxed text-neutral-300 sm:text-base">
                                {availableCount} unit armada terawat siap jalan hari ini. Pilih mobil favorit Anda dengan harga transparan dan potongan member otomatis.
                            </p>
                        </StaggerItem>
                    </StaggerContainer>
                </div>
            </section>

            {/* MAIN CONTENT CONTAINER */}
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 sm:px-6 lg:px-8">
                {/* FLOATING GLASS BOOKING SEARCH BAR */}
                <motion.form
                    onSubmit={handleExploreSearch}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.15, ease: MOVARA_EASE }}
                    className="bg-card/95 border-border relative z-20 -mt-10 grid gap-3 rounded-2xl border p-3 shadow-xl backdrop-blur-xl sm:grid-cols-12 sm:items-center lg:p-3.5"
                >
                    <div className="relative sm:col-span-5">
                        <Search className="text-muted-foreground pointer-events-none absolute top-3 left-3 size-4" />
                        <Input
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            placeholder="Cari mobil (Avanza, Fortuner, Brio)..."
                            className="h-10 border-0 bg-transparent pl-9 shadow-none focus-visible:ring-0"
                        />
                    </div>

                    <div className="border-border border-t pt-2 sm:col-span-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
                        <label htmlFor="home-branch-filter" className="text-muted-foreground mb-0.5 block text-[10px] font-medium uppercase">
                            Cabang
                        </label>
                        <select
                            id="home-branch-filter"
                            value={selectedBranch}
                            onChange={(e) => setSelectedBranch(e.target.value)}
                            className="text-foreground focus-visible:ring-ring h-7 w-full rounded-md bg-transparent text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
                        >
                            <option value="all" className="bg-background text-foreground">
                                Semua Cabang
                            </option>
                            {branchOptions.map(([id, name]) => (
                                <option key={id} value={id} className="bg-background text-foreground">
                                    {name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="border-border border-t pt-2 sm:col-span-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
                        <label
                            htmlFor="home-days-filter"
                            className="text-muted-foreground mb-0.5 flex items-center gap-1 text-[10px] font-medium uppercase"
                        >
                            <Calendar className="size-3" /> Durasi
                        </label>
                        <select
                            id="home-days-filter"
                            value={tripDays}
                            onChange={(e) => setTripDays(Number(e.target.value))}
                            className="text-foreground focus-visible:ring-ring h-7 w-full rounded-md bg-transparent text-xs font-medium focus-visible:ring-2 focus-visible:outline-none"
                        >
                            {[1, 2, 3, 5, 7, 14].map((d) => (
                                <option key={d} value={d} className="bg-background text-foreground">
                                    {d} Hari
                                </option>
                            ))}
                        </select>
                    </div>

                    <Button type="submit" size="lg" className="h-11 w-full rounded-xl sm:col-span-2">
                        Cari Armada
                    </Button>
                </motion.form>

                {/* ACTIONABLE ALERTS (UNPAID INVOICES / KYC) */}
                {(unpaidInvoices.length > 0 || data.verification_status !== 'verified') && (
                    <section className="grid gap-3 md:grid-cols-2">
                        {unpaidInvoices.map((inv) => (
                            <Card key={inv.id} className="interactive-card border-amber-500/40 bg-amber-500/[0.04]">
                                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
                                            <CreditCard className="size-5" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2 text-sm font-semibold">
                                                <span>Tagihan {inv.invoice_number}</span>
                                                <StatusBadge status="UNPAID" />
                                            </div>
                                            <div className="text-muted-foreground text-xs tabular-nums">
                                                Rp {Number(inv.total_amount).toLocaleString('id-ID')}
                                                {inv.due_at ? ` • Batas ${inv.due_at}` : ''}
                                            </div>
                                        </div>
                                    </div>
                                    <Button asChild size="sm">
                                        <Link href={`/billing/invoices/${inv.id}`}>Bayar Sekarang</Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}

                        {data.verification_status !== 'verified' && (
                            <Card className="interactive-card border-primary/30">
                                <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
                                    <div className="flex items-center gap-3">
                                        <div className="bg-muted flex size-10 items-center justify-center rounded-xl border">
                                            <ShieldCheck className="size-5" />
                                        </div>
                                        <div>
                                            <div className="text-sm font-semibold">Lengkapi Verifikasi KTP &amp; SIM</div>
                                            <div className="text-muted-foreground text-xs">
                                                Unggah sekali agar setiap pesanan Anda langsung diproses.
                                            </div>
                                        </div>
                                    </div>
                                    <Button asChild size="sm" variant="outline">
                                        <Link href="/customer/profile?tab=documents">Verifikasi Sekarang</Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        )}
                    </section>
                )}

                {/* FEATURED FLEET WITH INTERACTIVE CATEGORY TABS */}
                <section className="space-y-6">
                    <FadeInUp className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <h2 className="text-2xl font-semibold tracking-tight">Pilihan Mobil Siap Jalan Hari Ini</h2>
                            <p className="text-muted-foreground mt-1 text-sm">
                                Saring cepat berdasarkan kategori atau buka katalog lengkap untuk melihat seluruh cabang.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="border-border bg-muted/40 inline-flex rounded-full border p-1 text-xs">
                                {[
                                    { id: 'ALL', label: 'Semua' },
                                    { id: 'CITY', label: 'City Car' },
                                    { id: 'MPV', label: 'MPV' },
                                    { id: 'SUV', label: 'SUV' },
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveCategory(tab.id as 'ALL' | 'CITY' | 'MPV' | 'SUV')}
                                        className={`rounded-full px-3.5 py-1 font-medium transition-all ${
                                            activeCategory === tab.id
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            <Button asChild variant="outline" size="sm" className="rounded-full">
                                <Link href="/catalog">
                                    Lihat Katalog Lengkap
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        </div>
                    </FadeInUp>

                    {filteredVehicles.length === 0 ? (
                        <Card className="rounded-2xl">
                            <CardContent className="text-muted-foreground py-12 text-center text-sm">
                                Belum ada unit tersedia pada kategori ini. Cek semua pilihan di halaman Katalog Armada.
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredVehicles.map((v, idx) => (
                                <motion.div
                                    key={v.id}
                                    layout
                                    initial={{ opacity: 0, y: 14 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.25), ease: MOVARA_EASE }}
                                    className="flex"
                                >
                                    <Card className="interactive-card group flex w-full flex-col justify-between overflow-hidden rounded-2xl border">
                                        <div>
                                            <Link href={`/catalog/${v.id}`} className="block">
                                                <div className="relative">
                                                    <VehicleVisual
                                                        categoryCode={guessCategoryCode(v.category_name)}
                                                        alt={`${v.brand} ${v.model}`}
                                                        className="h-52 w-full border-b"
                                                    />
                                                    <span className="bg-background/90 border-border absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-md">
                                                        {v.category_name}
                                                    </span>
                                                    <span className="bg-background/90 border-border absolute top-3 right-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums backdrop-blur-md">
                                                        {v.year}
                                                    </span>
                                                </div>
                                            </Link>

                                            <div className="space-y-3 p-5">
                                                <Link href={`/catalog/${v.id}`} className="block hover:opacity-80">
                                                    <div className="text-muted-foreground text-xs">{v.brand}</div>
                                                    <h3 className="text-lg font-semibold tracking-tight">{v.model}</h3>
                                                </Link>
                                                <div className="text-muted-foreground flex flex-wrap gap-2 text-xs">
                                                    <span className="bg-muted/60 inline-flex items-center gap-1 rounded-lg px-2.5 py-1">
                                                        <MapPin className="size-3.5" /> {v.branch_name}
                                                    </span>
                                                    <span className="bg-muted/60 inline-flex items-center gap-1 rounded-lg px-2.5 py-1">
                                                        <Users className="size-3.5" /> {v.seat_capacity} kursi • {formatTransmission(v.transmission)}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="border-border flex items-center justify-between border-t px-5 py-4">
                                            <div>
                                                <div className="text-muted-foreground text-[11px]">Tarif harian</div>
                                                <div className="text-lg font-semibold tracking-tight tabular-nums">
                                                    Rp {Number(v.daily_rate).toLocaleString('id-ID')}
                                                </div>
                                            </div>
                                            <Button asChild size="sm" className="rounded-full px-4">
                                                <Link href={`/catalog/${v.id}`}>
                                                    Lihat &amp; Pesan
                                                    <ArrowRight className="size-3.5" />
                                                </Link>
                                            </Button>
                                        </div>
                                    </Card>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </section>

                {/* BENTO SPLIT: MEMBERSHIP CARD + RECENT TRIPS */}
                <FadeInUp className="grid gap-6 lg:grid-cols-12">
                    {/* DIGITAL MEMBERSHIP CARD */}
                    <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border bg-neutral-950 p-6 text-neutral-50 shadow-lg lg:col-span-5">
                        <img
                            src="/images/movara/auth-backdrop.jpg"
                            alt="Kartu Member MOVARA"
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-30"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-neutral-950/90 via-neutral-950/75 to-neutral-900/90" />

                        <div className="relative z-10 flex items-start justify-between gap-3">
                            <div>
                                <div className="text-[11px] font-semibold tracking-widest text-amber-400 uppercase">
                                    Keanggotaan MOVARA
                                </div>
                                <div className="mt-1 text-2xl font-semibold tracking-tight">{data.membership_name}</div>
                            </div>
                            <div className="flex size-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md">
                                <Award className="size-5 text-amber-400" />
                            </div>
                        </div>

                        <div className="relative z-10 my-6 grid grid-cols-2 gap-3">
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-md">
                                <div className="text-[11px] text-neutral-300">Diskon Otomatis</div>
                                <div className="mt-1 text-xl font-semibold tabular-nums">{data.membership_discount}%</div>
                            </div>
                            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-md">
                                <div className="text-[11px] text-neutral-300">Pesanan Aktif</div>
                                <div className="mt-1 text-xl font-semibold tabular-nums">{activeReservationsCount}</div>
                            </div>
                        </div>

                        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                            <div className="text-xs text-neutral-300">{userName}</div>
                            <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                            >
                                <Link href="/customer/profile?tab=documents">
                                    Kelola Profil &amp; Verifikasi
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        </div>
                    </div>

                    {/* RECENT TRIPS TIMELINE */}
                    <Card className="metric-card-surface flex flex-col justify-between rounded-3xl lg:col-span-7">
                        <CardContent className="flex h-full flex-col justify-between gap-5 p-6">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-lg font-semibold tracking-tight">Perjalanan Terbaru Anda</h3>
                                    <p className="text-muted-foreground text-xs">
                                        Pantau status pesanan, jadwal serah terima, dan riwayat sewa Anda.
                                    </p>
                                </div>
                                <Button asChild variant="ghost" size="sm" className="rounded-full text-xs">
                                    <Link href="/reservations">
                                        Lihat Semua
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </Button>
                            </div>

                            {recentReservations.length === 0 ? (
                                <div className="bg-muted/30 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center">
                                    <CalendarRange className="text-muted-foreground mb-2 size-7" />
                                    <div className="text-sm font-medium">Belum ada perjalanan tercatat</div>
                                    <p className="text-muted-foreground mt-1 max-w-xs text-xs">
                                        Mulai perjalanan pertama Anda dengan memilih mobil dari katalog armada MOVARA.
                                    </p>
                                    <Button asChild size="sm" className="mt-4 rounded-full">
                                        <Link href="/catalog">
                                            <Car className="size-3.5" />
                                            Pilih Mobil Pertama Anda
                                        </Link>
                                    </Button>
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {recentReservations.slice(0, 3).map((r) => (
                                        <Link
                                            key={r.id}
                                            href="/reservations"
                                            className="hover:bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors"
                                        >
                                            <div>
                                                <div className="text-sm font-semibold">{r.vehicle_label}</div>
                                                <div className="text-muted-foreground text-xs">
                                                    {r.booking_code} • {r.branch_name}
                                                </div>
                                                <div className="text-muted-foreground mt-0.5 text-[11px]">
                                                    {r.start_at} → {r.end_at}
                                                </div>
                                            </div>
                                            <StatusBadge status={r.status} />
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </FadeInUp>
            </div>
        </div>
    );
}
