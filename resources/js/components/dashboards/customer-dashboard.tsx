import { StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Link } from '@inertiajs/react';
import { ArrowRight, Award, CalendarPlus, Car, CreditCard, MapPin, Search, ShieldCheck, Sparkles, Users } from 'lucide-react';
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

export function CustomerDashboard({ userName, data }: { userName: string; data: CustomerDashboardData }) {
    const [selectedCategory, setSelectedCategory] = useState('Semua');
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<'cheapest' | 'newest'>('cheapest');

    const categories = useMemo(() => {
        const unique = Array.from(new Set(data.available_vehicles.map((v) => v.category_name)));
        return ['Semua', ...unique];
    }, [data.available_vehicles]);

    const filteredVehicles = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return data.available_vehicles
            .filter((v) => selectedCategory === 'Semua' || v.category_name === selectedCategory)
            .filter(
                (v) =>
                    !q ||
                    `${v.brand} ${v.model}`.toLowerCase().includes(q) ||
                    v.branch_name.toLowerCase().includes(q) ||
                    v.category_name.toLowerCase().includes(q),
            )
            .sort((a, b) => (sortBy === 'cheapest' ? Number(a.daily_rate) - Number(b.daily_rate) : b.year - a.year));
    }, [data.available_vehicles, selectedCategory, searchQuery, sortBy]);

    return (
        <div className="animate-fade-up flex flex-col gap-8 px-4 py-6 sm:px-6 md:py-8">
            <section className="hero-mesh border-border rounded-3xl border p-6 sm:p-8 lg:p-10">
                <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                    <div className="max-w-2xl space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={data.verification_status} label={`Verifikasi: ${data.verification_status}`} />
                            <span className="border-border bg-background/80 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm">
                                <Award className="size-3.5 text-primary" />
                                {data.membership_name} ({data.membership_discount}% diskon)
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
                            Halo, {userName} — siap untuk perjalanan berikutnya?
                        </h1>
                        <p className="text-muted-foreground text-sm leading-relaxed">
                            Jelajahi armada siap jalan dari cabang terdekat, filter sesuai kebutuhan, dan selesaikan pembayaran secara instan melalui DOKU Checkout.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5 shrink-0">
                        <Button asChild size="lg">
                            <Link href="/catalog">
                                <Car className="size-4" />
                                Jelajahi Katalog
                            </Link>
                        </Button>
                        <Button asChild size="lg" variant="outline">
                            <Link href="/reservations/create">
                                <CalendarPlus className="size-4" />
                                Booking Cepat
                            </Link>
                        </Button>
                        {data.verification_status !== 'verified' && (
                            <Button asChild size="lg" variant="outline">
                                <Link href="/customer/profile">
                                    <ShieldCheck className="size-4" />
                                    Lengkapi Verifikasi
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>
            </section>

            {data.unpaid_invoices.length > 0 && (
                <section className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold tracking-tight">Tagihan Menunggu Pembayaran</h2>
                        <Link href="/billing/invoices" className="text-muted-foreground hover:text-foreground text-xs font-medium">
                            Lihat semua tagihan →
                        </Link>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                        {data.unpaid_invoices.map((inv) => (
                            <Card key={inv.id} className="interactive-card border-amber-500/40">
                                <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold">{inv.invoice_number}</span>
                                            <StatusBadge status="UNPAID" />
                                        </div>
                                        <p className="text-muted-foreground mt-1 text-xs tabular-nums">
                                            Total: <strong>{inv.currency} {Number(inv.total_amount).toLocaleString('id-ID')}</strong>
                                            {inv.due_at ? ` • Jatuh tempo ${inv.due_at}` : ''}
                                        </p>
                                    </div>
                                    <Button asChild size="sm">
                                        <Link href={`/billing/invoices/${inv.id}`}>
                                            <CreditCard className="size-4" />
                                            Bayar Sekarang
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </section>
            )}

            <section className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                            <Sparkles className="size-4 text-primary" />
                            Katalog Armada Tersedia
                        </h2>
                        <p className="text-muted-foreground text-xs">Filter kategori, cari merek, atau urutkan tarif terbaik hari ini.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-52">
                            <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4" />
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari mobil atau cabang..."
                                className="h-9 pl-8 text-xs"
                            />
                        </div>
                        <div className="border-border inline-flex rounded-lg border p-0.5 text-xs">
                            <button
                                type="button"
                                onClick={() => setSortBy('cheapest')}
                                className={`rounded-md px-2.5 py-1 transition-colors ${sortBy === 'cheapest' ? 'bg-muted font-medium' : 'text-muted-foreground'}`}
                            >
                                Termurah
                            </button>
                            <button
                                type="button"
                                onClick={() => setSortBy('newest')}
                                className={`rounded-md px-2.5 py-1 transition-colors ${sortBy === 'newest' ? 'bg-muted font-medium' : 'text-muted-foreground'}`}
                            >
                                Terbaru
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    {categories.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`rounded-full border px-3.5 py-1 text-xs font-medium transition-all ${
                                selectedCategory === cat
                                    ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                    : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                {filteredVehicles.length === 0 ? (
                    <Card>
                        <CardContent className="text-muted-foreground py-10 text-center text-sm">
                            Tidak ada armada yang cocok dengan filter Anda. Coba pilih kategori lain.
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredVehicles.map((v) => (
                            <Card key={v.id} className="metric-card-surface interactive-card flex flex-col justify-between overflow-hidden">
                                <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="border-border bg-muted rounded-full border px-2.5 py-0.5 text-[11px] font-medium">
                                            {v.category_name}
                                        </span>
                                        <span className="text-muted-foreground text-xs tabular-nums">Tahun {v.year}</span>
                                    </div>
                                    <CardTitle className="mt-2 flex items-center gap-2 text-base">
                                        <div className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg border">
                                            <Car className="size-4" />
                                        </div>
                                        <span>
                                            {v.brand} {v.model}
                                        </span>
                                    </CardTitle>
                                    <CardDescription className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                                        <span className="inline-flex items-center gap-1">
                                            <MapPin className="size-3" />
                                            {v.branch_name}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <Users className="size-3" />
                                            {v.seat_capacity} kursi • {v.transmission}
                                        </span>
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="flex items-center justify-between border-t pt-4">
                                    <div>
                                        <div className="text-base font-semibold tabular-nums">
                                            IDR {Number(v.daily_rate).toLocaleString('id-ID')}
                                        </div>
                                        <div className="text-muted-foreground text-[11px]">per hari</div>
                                    </div>
                                    <Button asChild size="sm">
                                        <Link href={`/reservations/create?vehicle_id=${v.id}${v.branch_id ? `&branch_id=${v.branch_id}` : ''}`}>
                                            Pilih Unit
                                            <ArrowRight className="size-3.5" />
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </section>

            <section className="space-y-3">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold tracking-tight">Perjalanan &amp; Reservasi Terbaru</h2>
                    <Link href="/reservations" className="text-muted-foreground hover:text-foreground text-xs font-medium">
                        Semua reservasi →
                    </Link>
                </div>
                {data.recent_reservations.length === 0 ? (
                    <Card>
                        <CardContent className="text-muted-foreground py-8 text-center text-sm">
                            Belum ada riwayat reservasi. Mulai perjalanan pertama Anda sekarang.
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-3 md:grid-cols-2">
                        {data.recent_reservations.map((r) => (
                            <Card key={r.id} className="interactive-card">
                                <CardContent className="flex items-center justify-between gap-3 pt-5">
                                    <div>
                                        <div className="font-medium">{r.vehicle_label}</div>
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
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
