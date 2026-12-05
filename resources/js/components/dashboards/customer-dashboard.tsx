import { StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from '@inertiajs/react';
import { ArrowRight, Award, CalendarPlus, Car, CreditCard, MapPin, ShieldCheck, Users } from 'lucide-react';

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
    return (
        <div className="flex flex-col gap-8 px-4 py-6 sm:px-6 md:py-8">
            <section className="metric-card-surface border-border rounded-2xl border p-6 sm:p-8">
                <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                    <div className="max-w-2xl space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={data.verification_status} label={`Verifikasi: ${data.verification_status}`} />
                            <span className="border-border bg-muted inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium">
                                <Award className="size-3.5" />
                                {data.membership_name} ({data.membership_discount}% diskon)
                            </span>
                        </div>
                        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                            Halo, {userName} — siap untuk perjalanan berikutnya?
                        </h1>
                        <p className="text-muted-foreground text-sm leading-relaxed">
                            Pilih armada terbaik dari cabang terdekat, pantau status reservasi Anda, dan selesaikan pembayaran secara instan melalui DOKU Checkout.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5 shrink-0">
                        <Button asChild size="lg">
                            <Link href="/reservations/create">
                                <CalendarPlus className="size-4" />
                                Sewa Kendaraan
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
                            <Card key={inv.id} className="border-amber-500/35">
                                <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-semibold">{inv.invoice_number}</span>
                                            <StatusBadge status="UNPAID" />
                                        </div>
                                        <p className="text-muted-foreground mt-1 text-xs">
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
                <div className="flex items-end justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold tracking-tight">Armada Tersedia untuk Disewa</h2>
                        <p className="text-muted-foreground text-xs">Unit siap jalan hari ini dari cabang aktif MOVARA.</p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                        <Link href="/reservations/create">
                            Pesan Sekarang
                            <ArrowRight className="size-3.5" />
                        </Link>
                    </Button>
                </div>

                {data.available_vehicles.length === 0 ? (
                    <Card>
                        <CardContent className="text-muted-foreground py-8 text-center text-sm">
                            Saat ini belum ada unit yang tersedia. Silakan cek jadwal pada halaman pemesanan.
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {data.available_vehicles.map((v) => (
                            <Card key={v.id} className="metric-card-surface flex flex-col justify-between transition-colors hover:border-foreground/25">
                                <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="border-border bg-muted rounded-md border px-2 py-0.5 text-[11px] font-medium">
                                            {v.category_name}
                                        </span>
                                        <span className="text-muted-foreground text-xs">{v.year}</span>
                                    </div>
                                    <CardTitle className="mt-2 flex items-center gap-2 text-base">
                                        <Car className="size-4 shrink-0" />
                                        {v.brand} {v.model}
                                    </CardTitle>
                                    <CardDescription className="flex flex-wrap items-center gap-3 text-xs">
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
                                        <div className="text-base font-semibold">
                                            IDR {Number(v.daily_rate).toLocaleString('id-ID')}
                                        </div>
                                        <div className="text-muted-foreground text-[11px]">per hari</div>
                                    </div>
                                    <Button asChild size="sm" variant="outline">
                                        <Link href="/reservations/create">Pilih Unit</Link>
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
                            <Card key={r.id}>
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
