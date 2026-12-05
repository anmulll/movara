import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppearance } from '@/hooks/use-appearance';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    Activity,
    ArrowRight,
    BarChart3,
    CalendarRange,
    Car,
    CheckCircle2,
    CreditCard,
    MapPin,
    Moon,
    ShieldAlert,
    ShieldCheck,
    Sparkles,
    Sun,
    Wrench,
} from 'lucide-react';
import { useState } from 'react';

const FLEET_TIERS = [
    { id: 'CITY', label: 'City Car', examples: 'Honda Brio, Suzuki Ignis', rate: 250000, seats: 5 },
    { id: 'MPV', label: 'MPV Keluarga', examples: 'Toyota Avanza, Xpander, Xenia', rate: 350000, seats: 7 },
    { id: 'SUV', label: 'SUV Premium', examples: 'Toyota Fortuner', rate: 550000, seats: 7 },
];

const ROLE_EXPERIENCES = [
    {
        id: 'customer',
        label: 'Portal Pelanggan',
        title: 'Pengalaman Sewa Cepat Seperti Platform Modern',
        desc: 'Tanpa tampilan admin yang rumit — pelanggan langsung menjelajah katalog armada, memesan unit, mengunggah KTP/SIM, dan membayar via DOKU Checkout.',
        bullets: ['Katalog armada interaktif dengan filter kategori & tarif', 'Verifikasi identitas privat & diskon membership otomatis', 'Pelacakan status reservasi, rental, dan invoice real-time'],
    },
    {
        id: 'admin',
        label: 'Operasional Cabang',
        title: 'Meja Front-Desk Terpadu untuk Pickup & Return',
        desc: 'Admin Rental melihat antrean serah terima hari ini, rental aktif yang hampir jatuh tempo, verifikasi pelanggan, hingga peringatan geofence dalam satu layar.',
        bullets: ['Tombol instan Mulai Pickup & Catat Pengembalian + foto', 'Pencegahan double-booking dengan lock transaksi MySQL', 'Pencatatan laporan kerusakan dan denda langsung saat return'],
    },
    {
        id: 'finance',
        label: 'Keuangan & Billing',
        title: 'Kontrol Arus Kas, Rekonsiliasi & Refund 2-Tahap',
        desc: 'Finance Staff memantau invoice PAID vs UNPAID, memverifikasi webhook DOKU bertanda tangan, melakukan rekonsiliasi, serta menyetujui refund secara aman.',
        bullets: ['Snapshot harga otomatis dari Dynamic Pricing', 'Audit log webhook DOKU dengan sanitasi secret otomatis', 'Progress penagihan piutang & laporan BI finansial'],
    },
    {
        id: 'teknisi',
        label: 'Bengkel & Servis',
        title: 'Papan Kerja Work Order & Predictive Maintenance',
        desc: 'Teknisi fokus mengerjakan servis preventif/korektif, mencatat pemakaian sparepart, dan menindaklanjuti rekomendasi predictive maintenance berbasis histori unit.',
        bullets: ['Blokir otomatis unit maintenance agar tidak bisa dibooking', 'Scoring transparan rule_baseline_v1 berdasarkan odometer & biaya', 'Riwayat servis lengkap untuk keputusan peremajaan armada'],
    },
    {
        id: 'executive',
        label: 'Manager & Owner',
        title: 'Pusat Analitik BI, Risk & Decision Support',
        desc: 'Pengambil keputusan memantau utilisasi armada, pertumbuhan pendapatan lintas cabang, antrean review risiko HIGH/CRITICAL, serta rekomendasi ekspansi DSS.',
        bullets: ['Chart interaktif distribusi armada & pendapatan per cabang', 'Penilaian risiko 5 faktor otomatis sebelum konfirmasi sewa', 'Analisis DSS untuk akuisisi unit dan evaluasi cabang'],
    },
];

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
    const { appearance, updateAppearance } = useAppearance();
    const [selectedTierId, setSelectedTierId] = useState('MPV');
    const [days, setDays] = useState(3);
    const [memberDiscount, setMemberDiscount] = useState(0);
    const [activeRoleTab, setActiveRoleTab] = useState('customer');

    const selectedTier = FLEET_TIERS.find((t) => t.id === selectedTierId) ?? FLEET_TIERS[1];
    const subtotal = selectedTier.rate * days;
    const discountAmount = Math.round(subtotal * (memberDiscount / 100));
    const estimatedTotal = subtotal - discountAmount;

    const activeRole = ROLE_EXPERIENCES.find((r) => r.id === activeRoleTab) ?? ROLE_EXPERIENCES[0];

    const isDarkActive =
        appearance === 'dark' ||
        (appearance === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    return (
        <>
            <Head title="MOVARA — Vehicle Rental Management System" />
            <div className="bg-background text-foreground flex min-h-screen flex-col">
                <header className="border-border bg-background/85 sticky top-0 z-30 border-b backdrop-blur-md">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
                            <div className="relative flex size-7 shrink-0 items-center justify-center">
                                <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                                <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                            </div>
                            <span className="text-base font-semibold tracking-tight">MOVARA</span>
                        </Link>

                        <nav className="flex items-center gap-2">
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

                <main className="animate-fade-up mx-auto flex w-full max-w-6xl flex-1 flex-col gap-16 px-4 py-10 sm:px-6 md:py-16">
                    <section className="hero-mesh border-border relative overflow-hidden rounded-3xl border p-6 sm:p-10 lg:p-12">
                        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
                            <div className="space-y-6 lg:col-span-7">
                                <div className="border-border bg-background/80 text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-sm">
                                    <Sparkles className="size-3.5 text-primary" />
                                    <span>Platform Manajemen Rental Kendaraan Multi-Cabang</span>
                                </div>
                                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl lg:leading-[1.1]">
                                    Sewa Armada Lebih Cepat. Kelola Operasional Lebih Cerdas.
                                </h1>
                                <p className="text-muted-foreground max-w-xl text-base leading-relaxed">
                                    MOVARA menghubungkan portal pemesanan pelanggan, dynamic pricing, risk scoring, pembayaran DOKU, maintenance bengkel, hingga pelacakan GPS real-time dalam satu ekosistem terpadu.
                                </p>
                                <div className="flex flex-wrap items-center gap-3">
                                    {auth.user ? (
                                        <Button asChild size="lg">
                                            <Link href="/dashboard">
                                                Lanjut ke Workspace Anda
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
                                                <Link href="/register">Daftar Pelanggan</Link>
                                            </Button>
                                        </>
                                    )}
                                </div>
                                <div className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs">
                                    <span className="inline-flex items-center gap-1.5">
                                        <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" /> 15 Modul Terintegrasi
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" /> RBAC 7 Peran &amp; Multi-Cabang
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <Activity className="size-3.5 text-emerald-600 dark:text-emerald-400" /> Telemetri GPS &amp; Predictive
                                    </span>
                                </div>
                            </div>

                            <Card className="bg-card/95 border-border shadow-xl backdrop-blur-md lg:col-span-5">
                                <CardHeader className="pb-4">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <Car className="size-4" />
                                            Estimasi Tarif Sewa Instan
                                        </CardTitle>
                                        <span className="bg-muted text-muted-foreground rounded-md px-2 py-0.5 text-[11px] font-medium">
                                            Interaktif
                                        </span>
                                    </div>
                                    <CardDescription className="text-xs">
                                        Simulasikan biaya perjalanan Anda berdasarkan kategori armada dan durasi.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-3 gap-2">
                                        {FLEET_TIERS.map((tier) => {
                                            const active = tier.id === selectedTierId;
                                            return (
                                                <button
                                                    key={tier.id}
                                                    type="button"
                                                    onClick={() => setSelectedTierId(tier.id)}
                                                    className={`rounded-xl border p-2.5 text-left transition-all ${
                                                        active
                                                            ? 'border-primary bg-muted shadow-xs'
                                                            : 'border-border hover:bg-muted/50'
                                                    }`}
                                                >
                                                    <div className="text-xs font-semibold">{tier.label}</div>
                                                    <div className="text-muted-foreground mt-0.5 text-[11px] tabular-nums">
                                                        Rp {(tier.rate / 1000).toLocaleString('id-ID')}rb/hr
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="text-muted-foreground rounded-lg border border-dashed px-3 py-2 text-xs">
                                        Contoh unit: <strong className="text-foreground">{selectedTier.examples}</strong> ({selectedTier.seats} kursi)
                                    </div>

                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-muted-foreground">Durasi Sewa</span>
                                            <span className="font-semibold tabular-nums">{days} Hari</span>
                                        </div>
                                        <input
                                            type="range"
                                            min={1}
                                            max={14}
                                            value={days}
                                            onChange={(e) => setDays(Number(e.target.value))}
                                            className="accent-primary w-full cursor-pointer"
                                        />
                                        <div className="text-muted-foreground flex justify-between text-[10px]">
                                            <span>1 hari</span>
                                            <span>7 hari</span>
                                            <span>14 hari</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        {[
                                            { label: 'Reguler', pct: 0 },
                                            { label: 'Silver (-5%)', pct: 5 },
                                            { label: 'Gold (-10%)', pct: 10 },
                                        ].map((m) => (
                                            <button
                                                key={m.label}
                                                type="button"
                                                onClick={() => setMemberDiscount(m.pct)}
                                                className={`flex-1 rounded-lg border px-2 py-1.5 text-xs transition-colors ${
                                                    memberDiscount === m.pct
                                                        ? 'border-primary bg-primary text-primary-foreground font-medium'
                                                        : 'border-border text-muted-foreground hover:bg-muted'
                                                }`}
                                            >
                                                {m.label}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="bg-muted/60 rounded-xl border p-3.5">
                                        <div className="flex items-baseline justify-between">
                                            <span className="text-muted-foreground text-xs">Estimasi Total</span>
                                            <span className="text-2xl font-semibold tracking-tight tabular-nums">
                                                IDR {estimatedTotal.toLocaleString('id-ID')}
                                            </span>
                                        </div>
                                        {discountAmount > 0 && (
                                            <div className="mt-1 text-right text-[11px] text-emerald-600 dark:text-emerald-400">
                                                Hemat IDR {discountAmount.toLocaleString('id-ID')} dengan membership
                                            </div>
                                        )}
                                    </div>

                                    <Button asChild className="w-full">
                                        <Link href={auth.user ? '/reservations/create' : '/login'}>
                                            Lanjut Pesan Armada
                                            <ArrowRight className="size-4" />
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>
                    </section>

                    <section className="space-y-6">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                            <div>
                                <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Dirancang Khusus untuk Setiap Peran</h2>
                                <p className="text-muted-foreground text-sm">
                                    Setiap pengguna mendapatkan antarmuka dan alur kerja yang relevan dengan tugasnya.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {ROLE_EXPERIENCES.map((role) => (
                                <button
                                    key={role.id}
                                    type="button"
                                    onClick={() => setActiveRoleTab(role.id)}
                                    className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-all ${
                                        activeRoleTab === role.id
                                            ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                            : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                                    }`}
                                >
                                    {role.label}
                                </button>
                            ))}
                        </div>

                        <Card className="metric-card-surface">
                            <CardContent className="grid gap-6 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
                                <div className="space-y-2 lg:col-span-7">
                                    <span className="bg-muted text-muted-foreground inline-block rounded-md px-2.5 py-0.5 text-[11px] font-semibold uppercase">
                                        {activeRole.label}
                                    </span>
                                    <h3 className="text-xl font-semibold tracking-tight">{activeRole.title}</h3>
                                    <p className="text-muted-foreground text-sm leading-relaxed">{activeRole.desc}</p>
                                </div>
                                <div className="space-y-2.5 lg:col-span-5">
                                    {activeRole.bullets.map((bullet) => (
                                        <div key={bullet} className="bg-background/80 flex items-start gap-2.5 rounded-xl border p-3 text-xs">
                                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                            <span className="leading-relaxed">{bullet}</span>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    </section>

                    <section className="space-y-6">
                        <div className="space-y-1">
                            <h2 className="text-xl font-semibold tracking-tight md:text-2xl">Kapabilitas Utama Platform</h2>
                            <p className="text-muted-foreground text-sm">
                                Arsitektur Modular Monolith yang menyatukan transaksi inti, keamanan, dan analitik bisnis.
                            </p>
                        </div>
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {HIGHLIGHTS.map((item) => (
                                <Card key={item.title} className="metric-card-surface interactive-card">
                                    <CardHeader>
                                        <div className="bg-muted text-foreground mb-2 flex size-10 items-center justify-center rounded-xl border">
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
                    <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs sm:flex-row sm:px-6">
                        <span>MOVARA — Vehicle Rental Management System</span>
                        <span>Kelompok 3B • Universitas Hasanuddin</span>
                    </div>
                </footer>
            </div>
        </>
    );
}
