import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { Activity, ArrowRight, BarChart3, CalendarRange, CreditCard, MapPin, ShieldAlert, Wrench } from 'lucide-react';

const HIGHLIGHTS = [
    {
        icon: CalendarRange,
        title: 'Reservasi & Dynamic Pricing',
        desc: 'Cek ketersediaan armada real-time lintas cabang dengan kalkulasi harga otomatis sesuai durasi, musim, dan membership.',
    },
    {
        icon: CreditCard,
        title: 'Billing & DOKU Checkout',
        desc: 'Penerbitan invoice otomatis, pembayaran digital terverifikasi webhook, hingga alur rekonsiliasi & refund terstruktur.',
    },
    {
        icon: Wrench,
        title: 'Maintenance & Predictive',
        desc: 'Jadwal servis preventif, work order teknisi, pemakaian spare part, dan prediksi kebutuhan servis berbasis histori unit.',
    },
    {
        icon: MapPin,
        title: 'GPS Monitoring & Geofence',
        desc: 'Pantau lokasi kendaraan, kecepatan, status perangkat GPS, serta deteksi otomatis saat unit keluar batas geofence.',
    },
    {
        icon: ShieldAlert,
        title: 'Risk & Fraud Scoring',
        desc: 'Evaluasi skor risiko transaksi secara otomatis dengan antrean manual review untuk transaksi berisiko tinggi.',
    },
    {
        icon: BarChart3,
        title: 'BI & Decision Support',
        desc: 'Analitik performa cabang, utilisasi armada, pendapatan, dan rekomendasi ekspansi/peremajaan unit.',
    },
];

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;

    return (
        <>
            <Head title="MOVARA — Vehicle Rental Management System" />
            <div className="bg-background text-foreground flex min-h-screen flex-col">
                <header className="border-border bg-background/85 sticky top-0 z-30 border-b backdrop-blur-md">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
                        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
                            <div className="relative flex size-7 shrink-0 items-center justify-center">
                                <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                                <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                            </div>
                            <span className="text-base font-semibold tracking-tight">MOVARA</span>
                        </Link>

                        <nav className="flex items-center gap-2">
                            {auth.user ? (
                                <Button asChild size="sm">
                                    <Link href="/dashboard">
                                        Buka Dashboard
                                        <ArrowRight className="size-4" />
                                    </Link>
                                </Button>
                            ) : (
                                <>
                                    <Button asChild variant="ghost" size="sm">
                                        <Link href="/login">Masuk</Link>
                                    </Button>
                                    <Button asChild size="sm">
                                        <Link href="/register">Daftar Akun</Link>
                                    </Button>
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-6 py-14 md:py-20">
                    <section className="metric-card-surface border-border rounded-2xl border p-8 md:p-12">
                        <div className="max-w-3xl space-y-5">
                            <div className="border-border bg-muted text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium">
                                <Activity className="size-3.5" />
                                <span>Enterprise Vehicle Rental Management Platform</span>
                            </div>
                            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
                                Kelola Armada, Reservasi, Billing & Telemetri dalam Satu Sistem Terpadu.
                            </h1>
                            <p className="text-muted-foreground text-base leading-relaxed md:text-lg">
                                MOVARA menyatukan operasional sewa kendaraan multi-cabang — mulai dari pemesanan pelanggan, dynamic pricing, risk scoring, maintenance, hingga pelacakan GPS real-time.
                            </p>
                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                {auth.user ? (
                                    <Button asChild size="lg">
                                        <Link href="/dashboard">
                                            Lanjut ke Dashboard
                                            <ArrowRight className="size-4" />
                                        </Link>
                                    </Button>
                                ) : (
                                    <>
                                        <Button asChild size="lg">
                                            <Link href="/login">
                                                Masuk ke Portal
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                        <Button asChild variant="outline" size="lg">
                                            <Link href="/register">Registrasi Pelanggan</Link>
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>
                    </section>

                    <section className="space-y-6">
                        <div className="space-y-1">
                            <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Kapabilitas Utama Platform</h2>
                            <p className="text-muted-foreground text-sm">
                                Dirancang untuk Customer, Admin Rental, Manager Cabang, Finance, Teknisi, Owner, dan System Administrator.
                            </p>
                        </div>
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {HIGHLIGHTS.map((item) => (
                                <Card key={item.title} className="metric-card-surface">
                                    <CardHeader>
                                        <div className="bg-muted text-foreground mb-2 flex size-9 items-center justify-center rounded-lg border">
                                            <item.icon className="size-4" />
                                        </div>
                                        <CardTitle className="text-base">{item.title}</CardTitle>
                                        <CardDescription className="text-xs leading-relaxed">{item.desc}</CardDescription>
                                    </CardHeader>
                                </Card>
                            ))}
                        </div>
                    </section>
                </main>

                <footer className="border-border border-t py-6">
                    <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 text-xs sm:flex-row">
                        <span>MOVARA — Vehicle Rental Management System</span>
                        <span>Studio Admin UI</span>
                    </div>
                </footer>
            </div>
        </>
    );
}
