import { VehicleVisual } from '@/components/customer/vehicle-visual';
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
        title: 'Sewa Mobil Cepat, Transparan & Tanpa Ribet',
        desc: 'Pelanggan dapat langsung memilih unit dari katalog armada, memesan jadwal sewa, mengunggah KTP/SIM, dan membayar secara online dengan aman.',
        bullets: ['Katalog armada lengkap dengan filter kategori & harga', 'Verifikasi identitas privat & potongan harga member otomatis', 'Pantau status pesanan, sewa, dan tagihan secara langsung'],
    },
    {
        id: 'admin',
        label: 'Operasional Cabang',
        title: 'Meja Layanan Terpadu untuk Serah Terima Kendaraan',
        desc: 'Admin Cabang memantau antrean serah terima hari ini, masa sewa yang hampir berakhir, verifikasi pelanggan, hingga peringatan batas wilayah dalam satu tampilan.',
        bullets: ['Proses cepat serah terima & pengembalian kendaraan beserta foto', 'Jadwal pemesanan terkunci rapi agar tidak terjadi bentrok unit', 'Catat laporan kondisi kendaraan dan biaya tambahan langsung saat kembali'],
    },
    {
        id: 'finance',
        label: 'Keuangan & Tagihan',
        title: 'Pantau Arus Kas, Rekonsiliasi & Pengembalian Dana',
        desc: 'Tim Keuangan memantau tagihan lunas vs belum dibayar, memverifikasi pembayaran online secara otomatis, serta menyetujui pengembalian dana dengan aman.',
        bullets: ['Rincian harga otomatis tersimpan saat pesanan dibuat', 'Catatan pembayaran online terverifikasi tanpa campur tangan manual', 'Pantau penagihan piutang & laporan keuangan cabang'],
    },
    {
        id: 'teknisi',
        label: 'Bengkel & Servis',
        title: 'Daftar Tugas Servis & Pengingat Perawatan Berkala',
        desc: 'Teknisi fokus mengerjakan servis rutin maupun perbaikan, mencatat pemakaian suku cadang, dan menindaklanjuti unit yang mendekati jadwal perawatan.',
        bullets: ['Unit yang sedang diservis otomatis tidak bisa dipesan pelanggan', 'Perkiraan jadwal servis berdasarkan jarak tempuh & riwayat biaya', 'Riwayat perawatan lengkap untuk menjaga kondisi seluruh armada'],
    },
    {
        id: 'executive',
        label: 'Manager & Owner',
        title: 'Pusat Laporan Bisnis, Risiko & Rekomendasi Cabang',
        desc: 'Pimpinan dapat memantau tingkat pemakaian armada, pertumbuhan pendapatan tiap cabang, pemeriksaan transaksi berisiko, serta saran pengembangan armada.',
        bullets: ['Grafik interaktif pemakaian armada & pendapatan per cabang', 'Pemeriksaan risiko otomatis sebelum pesanan dikonfirmasi', 'Rekomendasi penambahan unit dan evaluasi performa cabang'],
    },
];

const HIGHLIGHTS = [
    {
        icon: CalendarRange,
        title: 'Pemesanan & Tarif Otomatis',
        desc: 'Cek ketersediaan unit lintas cabang secara langsung dengan hitungan tarif otomatis sesuai durasi, musim, dan tingkat member.',
    },
    {
        icon: CreditCard,
        title: 'Tagihan & Pembayaran Online',
        desc: 'Tagihan dibuat otomatis, pembayaran digital terverifikasi langsung, hingga proses pencocokan kas & pengembalian dana yang rapi.',
    },
    {
        icon: Wrench,
        title: 'Perawatan & Prediksi Servis',
        desc: 'Atur jadwal servis berkala, tugas teknisi, pemakaian suku cadang, dan pengingat servis sebelum kendaraan mengalami kendala.',
    },
    {
        icon: MapPin,
        title: 'Pantau GPS & Batas Wilayah',
        desc: 'Lihat lokasi kendaraan, kecepatan, status perangkat GPS, serta peringatan otomatis jika unit keluar dari area yang diizinkan.',
    },
    {
        icon: ShieldAlert,
        title: 'Pemeriksaan Risiko Transaksi',
        desc: 'Penilaian keamanan transaksi secara otomatis dengan antrean tinjauan khusus untuk pesanan yang memerlukan verifikasi tambahan.',
    },
    {
        icon: BarChart3,
        title: 'Laporan Bisnis & Rekomendasi',
        desc: 'Ringkasan performa cabang, tingkat pemakaian armada, pendapatan, dan saran pengadaan atau peremajaan kendaraan.',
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
                    <section className="border-border relative overflow-hidden rounded-3xl border bg-neutral-950 p-6 text-neutral-50 shadow-xl sm:p-10 lg:p-12">
                        <img
                            src="/images/movara/hero-showroom.jpg"
                            alt="Showroom Armada MOVARA"
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neutral-950/92 via-neutral-950/75 to-neutral-950/60" />
                        <div className="relative z-10 grid gap-10 lg:grid-cols-12 lg:items-center">
                            <div className="space-y-6 lg:col-span-7">
                                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-neutral-100 backdrop-blur-md">
                                    <Sparkles className="size-3.5 text-amber-400" />
                                    <span>Platform Rental Kendaraan Multi-Cabang</span>
                                </div>
                                <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl lg:leading-[1.1]">
                                    Sewa Armada Lebih Cepat. Kelola Operasional Lebih Cerdas.
                                </h1>
                                <p className="max-w-xl text-base leading-relaxed text-neutral-300">
                                    MOVARA menghubungkan pemesanan pelanggan, perhitungan tarif otomatis, pemeriksaan keamanan, pembayaran online, perawatan bengkel, hingga pemantauan GPS dalam satu tempat.
                                </p>
                                <div className="flex flex-wrap items-center gap-3">
                                    {auth.user ? (
                                        <Button asChild size="lg" className="bg-white text-neutral-950 hover:bg-neutral-200">
                                            <Link href="/dashboard">
                                                Lanjut ke Beranda Anda
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                    ) : (
                                        <>
                                            <Button asChild size="lg" className="bg-white text-neutral-950 hover:bg-neutral-200">
                                                <Link href="/login">
                                                    Masuk ke Portal
                                                    <ArrowRight className="size-4" />
                                                </Link>
                                            </Button>
                                            <Button
                                                asChild
                                                variant="outline"
                                                size="lg"
                                                className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                            >
                                                <Link href="/register">Daftar Pelanggan</Link>
                                            </Button>
                                        </>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs text-neutral-300">
                                    <span className="inline-flex items-center gap-1.5">
                                        <CheckCircle2 className="size-3.5 text-emerald-400" /> Armada Terawat &amp; Siap Jalan
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <ShieldCheck className="size-3.5 text-emerald-400" /> Multi-Cabang &amp; 7 Peran Terpadu
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <Activity className="size-3.5 text-emerald-400" /> Pantau GPS &amp; Jadwal Servis
                                    </span>
                                </div>
                            </div>

                            <Card className="bg-card/95 text-card-foreground border-border shadow-2xl backdrop-blur-md lg:col-span-5">
                                <CardHeader className="pb-3">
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
                                        Pilih kategori armada dan durasi untuk melihat perkiraan biaya secara langsung.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="relative overflow-hidden rounded-xl border">
                                        <VehicleVisual categoryCode={selectedTier.id} className="h-36 w-full" />
                                        <div className="absolute bottom-2 left-2 rounded-full bg-neutral-950/75 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                                            {selectedTier.label} • {selectedTier.seats}
                                        </div>
                                    </div>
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
