import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { FadeInUp, MOVARA_EASE, StaggerContainer, StaggerItem } from '@/components/motion-primitives';
import { StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Link, router } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { ArrowRight, Award, Calendar, Car, CreditCard, KeyRound, MapPin, Search, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface CustomerDashboardData {
    verification_status: string;
    membership_name: string;
    membership_discount: string | number;
    available_vehicles: {
        id: number;
        vehicle_code: string;
        brand: string;
        model: string;
        year: number;
        transmission: string;
        seat_capacity: number;
        category_name: string;
        branch_id?: number;
        branch_name: string;
        daily_rate: string | number;
    }[];
    recent_reservations: {
        id: number;
        booking_code: string;
        vehicle_label: string;
        branch_name: string;
        start_at: string | null;
        end_at: string | null;
        status: string;
        quoted_total: string | null;
        currency: string;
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
    if (n.includes('CITY')) return 'CITY';
    return 'MPV';
}

export function CustomerDashboard({ userName, data }: { userName: string; data: CustomerDashboardData }) {
    const [searchText, setSearchText] = useState('');
    const [selectedBranch, setSelectedBranch] = useState('all');
    const [tripDays, setTripDays] = useState(3);

    const branchOptions = useMemo(() => {
        const map = new Map<string, string>();
        data.available_vehicles.forEach((v) => {
            if (v.branch_id) map.set(String(v.branch_id), v.branch_name);
        });
        return Array.from(map.entries());
    }, [data.available_vehicles]);

    const handleExploreSearch = (e: React.FormEvent) => {
        e.preventDefault();
        const params: Record<string, string | number> = { days: tripDays };
        if (searchText.trim()) params.search = searchText.trim();
        if (selectedBranch !== 'all') params.branch_id = selectedBranch;
        router.get('/catalog', params);
    };

    return (
        <div className="flex flex-col gap-10 px-4 py-6 sm:px-6 md:py-10">
            <motion.section
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: MOVARA_EASE }}
                className="border-border relative overflow-hidden rounded-3xl border bg-neutral-950 p-6 text-neutral-50 shadow-xl sm:p-10 lg:p-12"
            >
                <img
                    src="/images/movara/hero-showroom.jpg"
                    alt="Armada MOVARA"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-neutral-950/80 via-neutral-950/65 to-neutral-950/90" />
                <div className="relative z-10 mx-auto max-w-4xl space-y-6 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                            <Sparkles className="size-3.5 text-amber-400" />
                            Halo, {userName}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                            <Award className="size-3.5 text-amber-400" />
                            Member {data.membership_name} ({data.membership_discount}% diskon)
                        </span>
                        <StatusBadge status={data.verification_status} />
                    </div>

                    <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl lg:leading-[1.1]">
                        Temukan Mobil Terbaik untuk Perjalanan Anda
                    </h1>
                    <p className="mx-auto max-w-2xl text-sm leading-relaxed text-neutral-300 sm:text-base">
                        Armada terawat di cabang terdekat, harga transparan tanpa biaya tersembunyi, dan pembayaran online yang aman.
                    </p>

                    <form
                        onSubmit={handleExploreSearch}
                        className="bg-card/95 text-card-foreground border-border mx-auto mt-4 grid max-w-3xl gap-2.5 rounded-2xl border p-2.5 text-left shadow-xl backdrop-blur-md sm:grid-cols-12 sm:items-center"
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

                        <div className="border-border border-t pt-2 sm:col-span-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2">
                            <select
                                value={selectedBranch}
                                onChange={(e) => setSelectedBranch(e.target.value)}
                                className="bg-transparent text-foreground h-10 w-full rounded-lg px-2 text-xs font-medium outline-none"
                            >
                                <option value="all">Semua Cabang</option>
                                {branchOptions.map(([id, name]) => (
                                    <option key={id} value={id}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="border-border flex items-center gap-1.5 border-t pt-2 sm:col-span-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-2">
                            <Calendar className="text-muted-foreground size-3.5 shrink-0" />
                            <select
                                value={tripDays}
                                onChange={(e) => setTripDays(Number(e.target.value))}
                                className="bg-transparent text-foreground h-10 w-full text-xs font-medium outline-none"
                            >
                                {[1, 2, 3, 5, 7, 14].map((d) => (
                                    <option key={d} value={d}>
                                        {d} Hari
                                    </option>
                                ))}
                            </select>
                        </div>

                        <Button type="submit" className="h-10 w-full rounded-xl sm:col-span-2">
                            Cari
                        </Button>
                    </form>
                </div>
            </motion.section>

            {(data.unpaid_invoices.length > 0 || data.verification_status !== 'verified') && (
                <section className="grid gap-3 md:grid-cols-2">
                    {data.unpaid_invoices.map((inv) => (
                        <Card key={inv.id} className="interactive-card border-amber-500/40 bg-amber-500/[0.03]">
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
                                            {inv.currency} {Number(inv.total_amount).toLocaleString('id-ID')}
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
                                        <div className="text-muted-foreground text-xs">Diperlukan agar pemesanan Anda langsung diproses.</div>
                                    </div>
                                </div>
                                <Button asChild size="sm" variant="outline">
                                    <Link href="/customer/profile">Verifikasi</Link>
                                </Button>
                            </CardContent>
                        </Card>
                    )}
                </section>
            )}

            <section className="space-y-5">
                <FadeInUp className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h2 className="text-xl font-semibold tracking-tight">Armada Pilihan Siap Jalan</h2>
                        <p className="text-muted-foreground text-xs">Unit tersedia hari ini — klik untuk langsung memesan atau jelajahi katalog lengkap.</p>
                    </div>
                    <Button asChild variant="outline" size="sm" className="rounded-full">
                        <Link href="/catalog">
                            Lihat Semua Armada
                            <ArrowRight className="size-3.5" />
                        </Link>
                    </Button>
                </FadeInUp>

                {data.available_vehicles.length === 0 ? (
                    <Card>
                        <CardContent className="text-muted-foreground py-10 text-center text-sm">
                            Saat ini belum ada unit tersedia. Cek jadwal di halaman katalog armada.
                        </CardContent>
                    </Card>
                ) : (
                    <StaggerContainer className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {data.available_vehicles.map((v) => (
                            <StaggerItem key={v.id} className="flex">
                                <Card className="interactive-card group flex w-full flex-col justify-between overflow-hidden rounded-2xl">
                                    <div>
                                        <div className="relative">
                                            <VehicleVisual categoryCode={guessCategoryCode(v.category_name)} alt={`${v.brand} ${v.model}`} className="h-48 w-full border-b" />
                                            <span className="bg-background/90 border-border absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm">
                                                {v.category_name}
                                            </span>
                                            <span className="bg-background/90 border-border absolute top-3 right-3 rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums backdrop-blur-sm">
                                                {v.year}
                                            </span>
                                        </div>
                                        <div className="space-y-2 p-5">
                                            <div>
                                                <div className="text-muted-foreground text-xs">{v.brand}</div>
                                                <h3 className="text-lg font-semibold tracking-tight">{v.model}</h3>
                                            </div>
                                            <div className="text-muted-foreground flex flex-wrap gap-3 text-xs">
                                                <span className="inline-flex items-center gap-1">
                                                    <MapPin className="size-3.5" /> {v.branch_name}
                                                </span>
                                                <span className="inline-flex items-center gap-1 capitalize">
                                                    <Users className="size-3.5" /> {v.seat_capacity} kursi • {v.transmission}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between border-t px-5 py-4">
                                        <div>
                                            <div className="text-base font-semibold tabular-nums">
                                                Rp {Number(v.daily_rate).toLocaleString('id-ID')}
                                            </div>
                                            <div className="text-muted-foreground text-[11px]">per hari</div>
                                        </div>
                                        <Button asChild size="sm" className="rounded-full">
                                            <Link href={`/reservations/create?vehicle_id=${v.id}${v.branch_id ? `&branch_id=${v.branch_id}` : ''}`}>
                                                Pesan
                                                <ArrowRight className="size-3.5" />
                                            </Link>
                                        </Button>
                                    </div>
                                </Card>
                            </StaggerItem>
                        ))}
                    </StaggerContainer>
                )}
            </section>

            <section className="space-y-4">
                <FadeInUp>
                    <h2 className="text-xl font-semibold tracking-tight">Cara Sewa di MOVARA</h2>
                </FadeInUp>
                <StaggerContainer className="grid gap-4 md:grid-cols-3">
                    {[
                        {
                            step: '01',
                            icon: Car,
                            title: 'Pilih Armada & Tanggal',
                            desc: 'Bandingkan unit lintas cabang, cek estimasi tarif otomatis, dan ajukan pemesanan dalam hitungan detik.',
                        },
                        {
                            step: '02',
                            icon: CreditCard,
                            title: 'Bayar Online Aman',
                            desc: 'Selesaikan pembayaran digital dengan verifikasi otomatis dan rincian tagihan yang transparan.',
                        },
                        {
                            step: '03',
                            icon: KeyRound,
                            title: 'Ambil Unit & Jalan',
                            desc: 'Tunjukkan kode pesanan di cabang pilihan, lakukan pengecekan singkat bersama petugas, dan nikmati perjalanan.',
                        },
                    ].map((item) => (
                        <StaggerItem key={item.step} className="flex">
                            <Card className="metric-card-surface interactive-card w-full rounded-2xl">
                                <CardContent className="space-y-3 p-6">
                                    <div className="flex items-center justify-between">
                                        <div className="bg-muted flex size-10 items-center justify-center rounded-xl border">
                                            <item.icon className="size-4" />
                                        </div>
                                        <span className="text-muted-foreground/50 font-mono text-2xl font-bold">{item.step}</span>
                                    </div>
                                    <h3 className="text-base font-semibold">{item.title}</h3>
                                    <p className="text-muted-foreground text-xs leading-relaxed">{item.desc}</p>
                                </CardContent>
                            </Card>
                        </StaggerItem>
                    ))}
                </StaggerContainer>
            </section>

            {data.recent_reservations.length > 0 && (
                <section className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-semibold tracking-tight">Perjalanan Terbaru Anda</h2>
                        <Link href="/reservations" className="text-muted-foreground hover:text-foreground text-xs font-medium">
                            Kelola semua perjalanan →
                        </Link>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                        {data.recent_reservations.slice(0, 4).map((r) => (
                            <Link key={r.id} href="/reservations" className="block">
                                <Card className="interactive-card rounded-2xl">
                                    <CardContent className="flex items-center justify-between gap-3 py-4">
                                        <div>
                                            <div className="font-semibold text-sm">{r.vehicle_label}</div>
                                            <div className="text-muted-foreground text-xs">
                                                {r.booking_code} • {r.branch_name}
                                            </div>
                                            <div className="text-muted-foreground mt-1 text-xs">
                                                {r.start_at} → {r.end_at}
                                            </div>
                                        </div>
                                        <StatusBadge status={r.status} />
                                    </CardContent>
                                </Card>
                            </Link>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
}
