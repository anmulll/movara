import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { FadeInUp, MOVARA_EASE, StaggerContainer, StaggerItem } from '@/components/motion-primitives';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppearance } from '@/hooks/use-appearance';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import {
    ArrowRight,
    Award,
    CalendarCheck,
    Car,
    CheckCircle2,
    ChevronDown,
    Clock,
    CreditCard,
    Fuel,
    MapPin,
    Moon,
    ShieldCheck,
    Sparkles,
    Star,
    Sun,
    Users,
    Wrench,
} from 'lucide-react';
import { useRef, useState } from 'react';

const FLEET_TIERS = [
    {
        id: 'CITY',
        label: 'City Car',
        tagline: 'Lincah & hemat bahan bakar untuk aktivitas dalam kota',
        examples: 'Honda Brio, Suzuki Ignis',
        rate: 250000,
        seats: 5,
        transmission: 'Otomatis / Manual',
        luggage: '2 Koper',
        popular: false,
    },
    {
        id: 'MPV',
        label: 'MPV Keluarga',
        tagline: 'Kabin luas dan nyaman untuk perjalanan keluarga maupun bisnis',
        examples: 'Toyota Avanza, Mitsubishi Xpander, Daihatsu Xenia',
        rate: 350000,
        seats: 7,
        transmission: 'Otomatis / Manual',
        luggage: '4 Koper',
        popular: true,
    },
    {
        id: 'SUV',
        label: 'SUV Premium',
        tagline: 'Tangguh di segala medan dengan kenyamanan kelas eksekutif',
        examples: 'Toyota Fortuner, Pajero Sport',
        rate: 550000,
        seats: 7,
        transmission: 'Otomatis',
        luggage: '5 Koper',
        popular: false,
    },
];

const BENEFITS = [
    {
        icon: Wrench,
        title: 'Armada Selalu Prima & Terawat',
        desc: 'Setiap kendaraan rutin melewati servis berkala dan pengecekan menyeluruh sebelum diserahkan kepada Anda.',
    },
    {
        icon: CreditCard,
        title: 'Harga Jujur Tanpa Biaya Tersembunyi',
        desc: 'Total biaya sewa langsung terlihat sejak awal, lengkap dengan potongan otomatis untuk pelanggan member.',
    },
    {
        icon: CalendarCheck,
        title: 'Jadwal Pasti & Bebas Bentrok',
        desc: 'Begitu pesanan dibuat, unit pilihan Anda langsung terkunci untuk jadwal perjalanan Anda.',
    },
    {
        icon: ShieldCheck,
        title: 'Pembayaran Online Aman & Instan',
        desc: 'Selesaikan pembayaran langsung dari ponsel atau laptop dengan konfirmasi otomatis tanpa kirim bukti manual.',
    },
    {
        icon: MapPin,
        title: 'Perjalanan Tenang dengan Pantauan GPS',
        desc: 'Seluruh armada dilengkapi pelacak aktif demi keamanan berkendara dan respon cepat saat dibutuhkan.',
    },
    {
        icon: Award,
        title: 'Keuntungan Member Hingga 10%',
        desc: 'Semakin sering bepergian bersama MOVARA, semakin hemat tarif sewa Anda dengan diskon member otomatis.',
    },
];

const STEPS = [
    {
        num: '01',
        title: 'Daftar & Verifikasi Cepat',
        desc: 'Buat akun gratis kurang dari 1 menit, lalu unggah foto KTP dan SIM aktif Anda satu kali saja.',
    },
    {
        num: '02',
        title: 'Pilih Mobil & Jadwal',
        desc: 'Jelajahi katalog armada yang tersedia di cabang terdekat dan sesuaikan durasi sewa Anda.',
    },
    {
        num: '03',
        title: 'Bayar Online Praktis',
        desc: 'Lakukan pembayaran digital dengan aman dan terima konfirmasi pesanan secara langsung.',
    },
    {
        num: '04',
        title: 'Ambil Kunci & Berangkat',
        desc: 'Datang ke cabang sesuai jadwal, cek kondisi mobil bersama petugas, dan nikmati perjalanan Anda.',
    },
];

const TESTIMONIALS = [
    {
        name: 'Raka Pratama',
        role: 'Perjalanan Dinas • Makassar',
        quote: 'Proses pesannya cepat sekali. Begitu sampai cabang, mobil sudah bersih, wangi, dan serah terima tidak sampai 10 menit.',
    },
    {
        name: 'Nadia Kusuma',
        role: 'Liburan Keluarga • MPV 5 Hari',
        quote: 'Suka banget karena estimasi harga dari awal sampai akhir sama persis, tidak ada biaya tambahan aneh-aneh. Mobilnya juga sangat nyaman.',
    },
    {
        name: 'Dimas Setiawan',
        role: 'Member Gold • Sewa Rutin',
        quote: 'Diskon member otomatis kepotong setiap kali booking. Pembayaran online langsung terverifikasi tanpa perlu chat admin berkali-kali.',
    },
];

const FAQS = [
    {
        q: 'Apa saja syarat untuk menyewa mobil di MOVARA?',
        a: 'Anda cukup mendaftar akun, lalu mengunggah foto KTP dan SIM A aktif pada halaman profil. Setelah terverifikasi, Anda bisa langsung memesan armada kapan saja.',
    },
    {
        q: 'Apakah harga yang tampil di kalkulator sudah termasuk biaya tersembunyi?',
        a: 'Tidak ada biaya tersembunyi. Rincian tarif harian, durasi sewa, dan potongan member ditampilkan transparan sebelum Anda melanjutkan ke pembayaran.',
    },
    {
        q: 'Bisakah saya mengubah jadwal sewa jika rencana perjalanan berubah?',
        a: 'Bisa. Anda dapat mengajukan perubahan jadwal langsung dari halaman Perjalanan Saya selama unit tersedia pada tanggal pengganti.',
    },
    {
        q: 'Bagaimana cara mendapatkan diskon member Silver atau Gold?',
        a: 'Pelanggan aktif yang sering menyewa bersama MOVARA akan mendapatkan peningkatan tingkat member dari tim kami, dan potongan 5% hingga 10% otomatis berlaku saat pemesanan.',
    },
];

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;
    const { appearance, updateAppearance } = useAppearance();
    const [selectedTierId, setSelectedTierId] = useState('MPV');
    const [days, setDays] = useState(3);
    const [memberDiscount, setMemberDiscount] = useState(0);
    const [openFaq, setOpenFaq] = useState<number | null>(0);

    const heroRef = useRef<HTMLElement>(null);
    const { scrollYProgress } = useScroll({
        target: heroRef,
        offset: ['start start', 'end start'],
    });
    const heroImageY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);
    const heroImageScale = useTransform(scrollYProgress, [0, 1], [1, 1.07]);
    const heroContentOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.25]);

    const selectedTier = FLEET_TIERS.find((t) => t.id === selectedTierId) ?? FLEET_TIERS[1];
    const subtotal = selectedTier.rate * days;
    const discountAmount = Math.round(subtotal * (memberDiscount / 100));
    const estimatedTotal = subtotal - discountAmount;

    const isDarkActive =
        appearance === 'dark' ||
        (appearance === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const primaryActionHref = auth.user ? '/catalog' : '/register';

    return (
        <>
            <Head title="MOVARA — Sewa Mobil Nyaman, Cepat & Transparan" />
            <div className="bg-background text-foreground flex min-h-screen flex-col">
                <header className="border-border/80 bg-background/85 sticky top-0 z-30 border-b backdrop-blur-xl">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
                            <div className="relative flex size-7 shrink-0 items-center justify-center">
                                <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                                <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                            </div>
                            <span className="text-base font-semibold tracking-tight">MOVARA</span>
                        </Link>

                        <nav className="text-muted-foreground hidden items-center gap-6 text-xs font-medium md:flex">
                            <a href="#simulasi" className="hover:text-foreground transition-colors">
                                Cek Biaya
                            </a>
                            <a href="#armada" className="hover:text-foreground transition-colors">
                                Pilihan Armada
                            </a>
                            <a href="#keunggulan" className="hover:text-foreground transition-colors">
                                Keunggulan
                            </a>
                            <a href="#cara-sewa" className="hover:text-foreground transition-colors">
                                Cara Sewa
                            </a>
                            <a href="#testimoni" className="hover:text-foreground transition-colors">
                                Testimoni
                            </a>
                            <a href="#faq" className="hover:text-foreground transition-colors">
                                FAQ
                            </a>
                        </nav>

                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-8 rounded-full"
                                onClick={() => updateAppearance(isDarkActive ? 'light' : 'dark')}
                                aria-label="Ganti tema"
                            >
                                {isDarkActive ? <Sun className="size-4" /> : <Moon className="size-4" />}
                            </Button>
                            {auth.user ? (
                                <Button asChild size="sm">
                                    <Link href="/dashboard">
                                        Buka Beranda
                                        <ArrowRight className="size-4" />
                                    </Link>
                                </Button>
                            ) : (
                                <>
                                    <Button asChild variant="ghost" size="sm">
                                        <Link href="/login">Masuk</Link>
                                    </Button>
                                    <Button asChild size="sm">
                                        <Link href="/register">Daftar Gratis</Link>
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </header>

                {/* FULL-VIEWPORT CINEMATIC HERO WITH PARALLAX */}
                <section
                    ref={heroRef}
                    className="relative flex min-h-[calc(100svh-4rem)] w-full flex-col justify-between overflow-hidden bg-neutral-950 text-neutral-50"
                >
                    <motion.img
                        src="/images/movara/hero-showroom.jpg"
                        alt="Showroom Armada MOVARA"
                        style={{ y: heroImageY, scale: heroImageScale }}
                        initial={{ opacity: 0, scale: 1.06 }}
                        animate={{ opacity: 0.82, scale: 1 }}
                        transition={{ duration: 1.1, ease: MOVARA_EASE }}
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center will-change-transform"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neutral-950/90 via-neutral-950/55 to-neutral-950/15" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-neutral-950 via-neutral-950/50 to-transparent" />

                    <motion.div
                        style={{ opacity: heroContentOpacity }}
                        className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-16 sm:px-6 lg:py-20"
                    >
                        <StaggerContainer inView={false} staggerDelay={0.1} delayChildren={0.12} className="max-w-xl space-y-6">
                            <StaggerItem y={16}>
                                <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-neutral-100 backdrop-blur-md">
                                    <Sparkles className="size-3.5 text-amber-400" />
                                    <span>Sewa Mobil Terpercaya • Mulai Rp 250.000 / Hari</span>
                                </div>
                            </StaggerItem>

                            <StaggerItem y={22}>
                                <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
                                    Perjalanan Nyaman Dimulai dari Mobil yang Tepat.
                                </h1>
                            </StaggerItem>

                            <StaggerItem y={18}>
                                <p className="max-w-lg text-base leading-relaxed text-neutral-200 sm:text-lg">
                                    Pesan mobil bersih dan terawat langsung dari ponsel Anda. Harga transparan sejak awal, serah terima cepat di cabang terdekat, dan dukungan penuh selama perjalanan.
                                </p>
                            </StaggerItem>

                            <StaggerItem y={16}>
                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    {auth.user ? (
                                        <>
                                            <Button
                                                asChild
                                                size="lg"
                                                className="h-11 bg-white px-6 text-neutral-950 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-neutral-200"
                                            >
                                                <Link href="/catalog">
                                                    Jelajahi Katalog Armada
                                                    <ArrowRight className="size-4" />
                                                </Link>
                                            </Button>
                                            <Button
                                                asChild
                                                variant="outline"
                                                size="lg"
                                                className="h-11 border-white/30 bg-white/10 px-6 text-white backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white/20 hover:text-white"
                                            >
                                                <a href="#simulasi">Cek Perkiraan Biaya</a>
                                            </Button>
                                        </>
                                    ) : (
                                        <>
                                            <Button
                                                asChild
                                                size="lg"
                                                className="h-11 bg-white px-6 text-neutral-950 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-neutral-200"
                                            >
                                                <Link href="/register">
                                                    Daftar &amp; Mulai Sewa
                                                    <ArrowRight className="size-4" />
                                                </Link>
                                            </Button>
                                            <Button
                                                asChild
                                                variant="outline"
                                                size="lg"
                                                className="h-11 border-white/30 bg-white/10 px-6 text-white backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white/20 hover:text-white"
                                            >
                                                <a href="#simulasi">Cek Perkiraan Biaya</a>
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </StaggerItem>

                            <StaggerItem y={14}>
                                <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-3 text-xs text-neutral-200">
                                    <span className="inline-flex items-center gap-1.5">
                                        <Star className="size-3.5 fill-amber-400 text-amber-400" />
                                        <strong className="text-white">4,9/5</strong> Kepuasan Pelanggan
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <CheckCircle2 className="size-3.5 text-emerald-400" />
                                        100% Unit Servis Berkala
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <ShieldCheck className="size-3.5 text-emerald-400" />
                                        Pembayaran Online Aman
                                    </span>
                                </div>
                            </StaggerItem>
                        </StaggerContainer>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.75, duration: 0.6, ease: MOVARA_EASE }}
                        className="relative z-10 flex justify-center pb-6"
                    >
                        <a
                            href="#simulasi"
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs text-neutral-200 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white"
                        >
                            <span>Gulir untuk cek biaya &amp; armada</span>
                            <ChevronDown className="size-3.5 animate-bounce" />
                        </a>
                    </motion.div>
                </section>

                <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-4 py-14 sm:px-6 md:py-16">
                    {/* TRUST METRICS STRIP */}
                    <StaggerContainer className="grid grid-cols-2 gap-4 md:grid-cols-4">
                        {[
                            { value: '15+ Unit', label: 'Armada terawat siap jalan' },
                            { value: '10 Menit', label: 'Proses serah terima di cabang' },
                            { value: 'Diskon 10%', label: 'Keuntungan khusus member setia' },
                            { value: '24 Jam', label: 'Pemantauan GPS & bantuan darurat' },
                        ].map((stat) => (
                            <StaggerItem key={stat.label}>
                                <div className="bg-card metric-card-surface movara-accent-strip interactive-card rounded-2xl border p-5 text-center shadow-sm">
                                    <div className="text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{stat.value}</div>
                                    <div className="text-muted-foreground mt-1 text-xs">{stat.label}</div>
                                </div>
                            </StaggerItem>
                        ))}
                    </StaggerContainer>

                    {/* INTERACTIVE PRICE ESTIMATOR SECTION */}
                    <section id="simulasi" className="scroll-mt-24 space-y-6">
                        <FadeInUp className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                            <div>
                                <span className="text-primary text-xs font-semibold tracking-wider uppercase">Simulasi Harga</span>
                                <h2 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">
                                    Cek Perkiraan Biaya Sewa Anda
                                </h2>
                                <p className="text-muted-foreground mt-1 text-sm">
                                    Pilih kategori mobil, atur durasi sewa, dan lihat estimasi biaya secara transparan sebelum memesan.
                                </p>
                            </div>
                            <span className="bg-primary/10 text-primary inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium">
                                <Car className="size-3.5" />
                                Hitung Otomatis
                            </span>
                        </FadeInUp>

                        <FadeInUp delay={0.08}>
                            <Card className="overflow-hidden border shadow-md">
                                <div className="grid lg:grid-cols-12">
                                    <div className="relative flex flex-col justify-between overflow-hidden bg-neutral-100 lg:col-span-5 dark:bg-neutral-900">
                                        <AnimatePresence mode="wait">
                                            <motion.div
                                                key={selectedTier.id}
                                                initial={{ opacity: 0, scale: 1.04 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                exit={{ opacity: 0, scale: 0.98 }}
                                                transition={{ duration: 0.4, ease: MOVARA_EASE }}
                                                className="h-64 w-full lg:h-full lg:min-h-[360px]"
                                            >
                                                <VehicleVisual
                                                    categoryCode={selectedTier.id}
                                                    alt={selectedTier.label}
                                                    className="h-full w-full"
                                                />
                                            </motion.div>
                                        </AnimatePresence>
                                        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-5 text-white">
                                            <AnimatePresence mode="wait">
                                                <motion.div
                                                    key={selectedTier.id}
                                                    initial={{ opacity: 0, y: 8 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: -6 }}
                                                    transition={{ duration: 0.3, ease: MOVARA_EASE }}
                                                >
                                                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-md">
                                                        {selectedTier.label} • {selectedTier.seats} Kursi
                                                    </div>
                                                    <div className="mt-1.5 text-sm font-semibold">{selectedTier.examples}</div>
                                                    <div className="text-xs text-neutral-200">{selectedTier.tagline}</div>
                                                </motion.div>
                                            </AnimatePresence>
                                        </div>
                                    </div>

                                    <div className="flex flex-col justify-between gap-5 p-6 lg:col-span-7 lg:p-8">
                                        <div className="space-y-5">
                                            <div className="space-y-2">
                                                <div className="text-xs font-medium text-muted-foreground">1. Pilih Kategori Armada</div>
                                                <div className="grid grid-cols-3 gap-2.5">
                                                    {FLEET_TIERS.map((tier) => {
                                                        const active = tier.id === selectedTierId;
                                                        return (
                                                            <motion.button
                                                                key={tier.id}
                                                                type="button"
                                                                whileTap={{ scale: 0.98 }}
                                                                onClick={() => setSelectedTierId(tier.id)}
                                                                className={`rounded-xl border p-3 text-left transition-all ${
                                                                    active
                                                                        ? 'border-primary bg-primary/5 ring-primary/20 ring-1 shadow-xs'
                                                                        : 'border-border hover:bg-muted/50'
                                                                }`}
                                                            >
                                                                <div className="text-xs font-semibold sm:text-sm">{tier.label}</div>
                                                                <div className="text-muted-foreground mt-0.5 text-xs tabular-nums">
                                                                    Rp {(tier.rate / 1000).toLocaleString('id-ID')}rb/hr
                                                                </div>
                                                            </motion.button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-medium text-muted-foreground">2. Tentukan Durasi Sewa</span>
                                                    <span className="bg-muted rounded-md px-2 py-0.5 font-semibold tabular-nums">
                                                        {days} Hari
                                                    </span>
                                                </div>
                                                <input
                                                    type="range"
                                                    min={1}
                                                    max={14}
                                                    value={days}
                                                    onChange={(e) => setDays(Number(e.target.value))}
                                                    className="accent-primary w-full cursor-pointer"
                                                />
                                                <div className="text-muted-foreground flex justify-between text-[11px]">
                                                    <span>1 hari</span>
                                                    <span>7 hari</span>
                                                    <span>14 hari</span>
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <div className="text-xs font-medium text-muted-foreground">3. Simulasi Tingkat Member</div>
                                                <div className="flex items-center gap-2">
                                                    {[
                                                        { label: 'Reguler', pct: 0 },
                                                        { label: 'Silver (-5%)', pct: 5 },
                                                        { label: 'Gold (-10%)', pct: 10 },
                                                    ].map((m) => (
                                                        <motion.button
                                                            key={m.label}
                                                            type="button"
                                                            whileTap={{ scale: 0.97 }}
                                                            onClick={() => setMemberDiscount(m.pct)}
                                                            className={`flex-1 rounded-xl border px-3 py-2 text-xs transition-colors ${
                                                                memberDiscount === m.pct
                                                                    ? 'border-primary bg-primary text-primary-foreground font-medium'
                                                                    : 'border-border text-muted-foreground hover:bg-muted'
                                                            }`}
                                                        >
                                                            {m.label}
                                                        </motion.button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-muted/50 flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between">
                                            <div>
                                                <div className="text-muted-foreground text-xs">Perkiraan Total Biaya</div>
                                                <motion.div
                                                    key={estimatedTotal}
                                                    initial={{ opacity: 0.5, y: 4 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ duration: 0.25, ease: MOVARA_EASE }}
                                                    className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl"
                                                >
                                                    Rp {estimatedTotal.toLocaleString('id-ID')}
                                                </motion.div>
                                                {discountAmount > 0 && (
                                                    <div className="mt-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                                        Hemat Rp {discountAmount.toLocaleString('id-ID')} dengan diskon member
                                                    </div>
                                                )}
                                            </div>
                                            <Button asChild size="lg" className="shrink-0">
                                                <Link href={auth.user ? '/reservations/create' : '/register'}>
                                                    Pesan Mobil Sekarang
                                                    <ArrowRight className="size-4" />
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        </FadeInUp>
                    </section>

                    {/* FLEET SHOWCASE */}
                    <section id="armada" className="scroll-mt-24 space-y-8">
                        <FadeInUp className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                            <div className="space-y-1.5">
                                <span className="text-primary text-xs font-semibold tracking-wider uppercase">Pilihan Armada</span>
                                <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
                                    Siap Menemani Setiap Rencana Perjalanan Anda
                                </h2>
                                <p className="text-muted-foreground max-w-2xl text-sm">
                                    Dari urusan kerja harian di dalam kota hingga liburan panjang bersama keluarga, pilih kendaraan yang paling pas untuk kebutuhan Anda.
                                </p>
                            </div>
                            <Button asChild variant="outline" size="sm" className="shrink-0">
                                <Link href={primaryActionHref}>
                                    Lihat Semua Armada
                                    <ArrowRight className="size-4" />
                                </Link>
                            </Button>
                        </FadeInUp>

                        <StaggerContainer className="grid gap-6 md:grid-cols-3">
                            {FLEET_TIERS.map((tier) => (
                                <StaggerItem key={tier.id} className="flex">
                                    <Card className="interactive-card group flex w-full flex-col overflow-hidden border">
                                        <div className="relative">
                                            <VehicleVisual categoryCode={tier.id} alt={tier.label} className="h-52 w-full" />
                                            {tier.popular && (
                                                <span className="bg-primary text-primary-foreground absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-semibold shadow-sm">
                                                    Paling Diminati
                                                </span>
                                            )}
                                        </div>
                                        <CardHeader className="pb-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <CardTitle className="text-lg">{tier.label}</CardTitle>
                                                    <CardDescription className="mt-1 text-xs leading-relaxed">{tier.tagline}</CardDescription>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="flex flex-1 flex-col justify-between gap-5">
                                            <div className="space-y-3">
                                                <div className="text-muted-foreground grid grid-cols-2 gap-2 text-xs">
                                                    <span className="bg-muted/50 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5">
                                                        <Users className="size-3.5" /> {tier.seats} Penumpang
                                                    </span>
                                                    <span className="bg-muted/50 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5">
                                                        <Fuel className="size-3.5" /> {tier.transmission}
                                                    </span>
                                                </div>
                                                <p className="text-muted-foreground text-xs">
                                                    Termasuk: <span className="text-foreground font-medium">{tier.examples}</span>
                                                </p>
                                            </div>

                                            <div className="border-border flex items-center justify-between border-t pt-4">
                                                <div>
                                                    <div className="text-muted-foreground text-[11px]">Mulai dari</div>
                                                    <div className="text-lg font-semibold tabular-nums">
                                                        Rp {tier.rate.toLocaleString('id-ID')}
                                                        <span className="text-muted-foreground text-xs font-normal">/hari</span>
                                                    </div>
                                                </div>
                                                <Button asChild size="sm">
                                                    <Link href={primaryActionHref}>
                                                        Pilih Unit
                                                        <ArrowRight className="size-3.5" />
                                                    </Link>
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </StaggerItem>
                            ))}
                        </StaggerContainer>
                    </section>

                    {/* BENEFITS */}
                    <section id="keunggulan" className="scroll-mt-24 space-y-8">
                        <FadeInUp className="mx-auto max-w-2xl space-y-2 text-center">
                            <span className="text-primary text-xs font-semibold tracking-wider uppercase">Kenapa MOVARA?</span>
                            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
                                Dirancang Agar Sewa Mobil Terasa Mudah dan Menenangkan
                            </h2>
                            <p className="text-muted-foreground text-sm">
                                Tidak perlu lagi khawatir soal kondisi mobil, harga yang berubah-ubah, atau proses verifikasi yang berbelit.
                            </p>
                        </FadeInUp>

                        <StaggerContainer className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {BENEFITS.map((item) => (
                                <StaggerItem key={item.title} className="flex">
                                    <Card className="metric-card-surface interactive-card w-full">
                                        <CardHeader>
                                            <div className="bg-muted text-foreground mb-2 flex size-10 items-center justify-center rounded-xl border">
                                                <item.icon className="size-4" />
                                            </div>
                                            <CardTitle className="text-base">{item.title}</CardTitle>
                                            <CardDescription className="text-xs leading-relaxed">{item.desc}</CardDescription>
                                        </CardHeader>
                                    </Card>
                                </StaggerItem>
                            ))}
                        </StaggerContainer>
                    </section>

                    {/* HOW IT WORKS */}
                    <section id="cara-sewa" className="movara-grid-pattern scroll-mt-24 rounded-3xl border p-6 sm:p-10">
                        <FadeInUp className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                            <div>
                                <span className="text-primary text-xs font-semibold tracking-wider uppercase">Cara Sewa</span>
                                <h2 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">
                                    4 Langkah Mudah Menuju Perjalanan Anda
                                </h2>
                            </div>
                            <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
                                <Clock className="size-3.5" /> Seluruh proses bisa diselesaikan dari HP
                            </span>
                        </FadeInUp>

                        <StaggerContainer className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {STEPS.map((step) => (
                                <StaggerItem key={step.num} className="flex">
                                    <div className="bg-card/95 interactive-card flex w-full flex-col gap-3 rounded-2xl border p-5 backdrop-blur-sm">
                                        <span className="bg-primary text-primary-foreground inline-flex size-9 items-center justify-center rounded-xl text-xs font-semibold tabular-nums">
                                            {step.num}
                                        </span>
                                        <h3 className="text-base font-semibold tracking-tight">{step.title}</h3>
                                        <p className="text-muted-foreground text-xs leading-relaxed">{step.desc}</p>
                                    </div>
                                </StaggerItem>
                            ))}
                        </StaggerContainer>
                    </section>

                    {/* TESTIMONIALS */}
                    <section id="testimoni" className="scroll-mt-24 space-y-8">
                        <FadeInUp className="mx-auto max-w-2xl space-y-2 text-center">
                            <span className="text-primary text-xs font-semibold tracking-wider uppercase">Cerita Pelanggan</span>
                            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
                                Dipercaya untuk Perjalanan Bisnis &amp; Keluarga
                            </h2>
                        </FadeInUp>

                        <StaggerContainer className="grid gap-4 md:grid-cols-3">
                            {TESTIMONIALS.map((item) => (
                                <StaggerItem key={item.name} className="flex">
                                    <Card className="metric-card-surface interactive-card flex w-full flex-col justify-between">
                                        <CardContent className="space-y-4 pt-6">
                                            <div className="flex gap-0.5 text-amber-500">
                                                {Array.from({ length: 5 }).map((_, i) => (
                                                    <Star key={i} className="size-4 fill-current" />
                                                ))}
                                            </div>
                                            <p className="text-sm leading-relaxed">&ldquo;{item.quote}&rdquo;</p>
                                            <div className="border-border border-t pt-3">
                                                <div className="text-sm font-semibold">{item.name}</div>
                                                <div className="text-muted-foreground text-xs">{item.role}</div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </StaggerItem>
                            ))}
                        </StaggerContainer>
                    </section>

                    {/* FAQ */}
                    <section id="faq" className="scroll-mt-24 mx-auto w-full max-w-3xl space-y-6">
                        <FadeInUp className="space-y-1.5 text-center">
                            <span className="text-primary text-xs font-semibold tracking-wider uppercase">Pertanyaan Umum</span>
                            <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Hal yang Sering Ditanyakan</h2>
                        </FadeInUp>

                        <StaggerContainer className="space-y-2.5">
                            {FAQS.map((item, idx) => {
                                const isOpen = openFaq === idx;
                                return (
                                    <StaggerItem key={item.q} y={12}>
                                        <div className="bg-card overflow-hidden rounded-2xl border transition-colors">
                                            <button
                                                type="button"
                                                onClick={() => setOpenFaq(isOpen ? null : idx)}
                                                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium"
                                            >
                                                <span>{item.q}</span>
                                                <motion.span
                                                    animate={{ rotate: isOpen ? 180 : 0 }}
                                                    transition={{ duration: 0.28, ease: MOVARA_EASE }}
                                                >
                                                    <ChevronDown className="text-muted-foreground size-4 shrink-0" />
                                                </motion.span>
                                            </button>
                                            <AnimatePresence initial={false}>
                                                {isOpen && (
                                                    <motion.div
                                                        initial={{ height: 0, opacity: 0 }}
                                                        animate={{ height: 'auto', opacity: 1 }}
                                                        exit={{ height: 0, opacity: 0 }}
                                                        transition={{ duration: 0.3, ease: MOVARA_EASE }}
                                                        className="overflow-hidden"
                                                    >
                                                        <div className="text-muted-foreground border-border border-t px-5 py-4 text-xs leading-relaxed">
                                                            {item.a}
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </StaggerItem>
                                );
                            })}
                        </StaggerContainer>
                    </section>

                    {/* FINAL CONVERSION CTA */}
                    <FadeInUp>
                        <section className="border-border relative overflow-hidden rounded-3xl border bg-neutral-950 p-8 text-center text-neutral-50 shadow-xl sm:p-12">
                            <img
                                src="/images/movara/auth-backdrop.jpg"
                                alt="Siap berangkat bersama MOVARA"
                                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neutral-950/95 via-neutral-950/75 to-neutral-950/85" />
                            <div className="relative z-10 mx-auto max-w-2xl space-y-5">
                                <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl md:text-4xl">
                                    Siap Berangkat Lebih Nyaman Hari Ini?
                                </h2>
                                <p className="text-sm leading-relaxed text-neutral-300 sm:text-base">
                                    Daftar akun gratis dalam hitungan detik, lihat ketersediaan mobil di cabang terdekat, dan pesan perjalanan Anda tanpa ribet.
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                                    {auth.user ? (
                                        <Button asChild size="lg" className="bg-white text-neutral-950 hover:bg-neutral-200">
                                            <Link href="/catalog">
                                                Pilih Mobil Sekarang
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                    ) : (
                                        <>
                                            <Button asChild size="lg" className="bg-white text-neutral-950 hover:bg-neutral-200">
                                                <Link href="/register">
                                                    Daftar Akun Gratis
                                                    <ArrowRight className="size-4" />
                                                </Link>
                                            </Button>
                                            <Button
                                                asChild
                                                variant="outline"
                                                size="lg"
                                                className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                            >
                                                <Link href="/login">Sudah Punya Akun? Masuk</Link>
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </section>
                    </FadeInUp>
                </main>

                <footer className="border-border mt-12 border-t py-8">
                    <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs sm:flex-row sm:px-6">
                        <div className="flex items-center gap-2 text-foreground font-semibold">
                            <span>MOVARA</span>
                            <span className="text-muted-foreground font-normal">• Layanan Sewa Kendaraan Multi-Cabang</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-5">
                            <a href="#armada" className="hover:text-foreground">
                                Pilihan Armada
                            </a>
                            <a href="#keunggulan" className="hover:text-foreground">
                                Keunggulan
                            </a>
                            <a href="#cara-sewa" className="hover:text-foreground">
                                Cara Sewa
                            </a>
                            <Link href="/login" className="hover:text-foreground">
                                Masuk
                            </Link>
                            <Link href="/register" className="hover:text-foreground">
                                Daftar
                            </Link>
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}
