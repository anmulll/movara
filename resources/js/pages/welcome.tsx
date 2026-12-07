import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { FadeInUp, MOVARA_EASE } from '@/components/motion-primitives';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAppearance } from '@/hooks/use-appearance';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    ArrowDown,
    ArrowRight,
    CalendarCheck,
    ChevronDown,
    CreditCard,
    Luggage,
    MapPin,
    Menu,
    MessageCircle,
    Moon,
    ShieldCheck,
    SlidersHorizontal,
    Sun,
    Users,
    Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';

const FLEET_TIERS = [
    {
        id: 'MPV',
        label: 'MPV Keluarga',
        tagline: 'Kabin luas dan senyap untuk perjalanan keluarga, rombongan kerja, maupun perjalanan antarkota yang santai.',
        examples: 'Toyota Avanza, Mitsubishi Xpander, Daihatsu Xenia',
        rate: 350000,
        seats: 7,
        transmission: 'Otomatis / Manual',
        luggage: '4 Koper',
        featured: true,
    },
    {
        id: 'CITY',
        label: 'City Car',
        tagline: 'Lincah menembus lalu lintas kota dan sangat hemat bahan bakar untuk agenda harian.',
        examples: 'Honda Brio, Suzuki Ignis',
        rate: 250000,
        seats: 5,
        transmission: 'Otomatis / Manual',
        luggage: '2 Koper',
        featured: false,
    },
    {
        id: 'SUV',
        label: 'SUV Eksekutif',
        tagline: 'Performa tangguh di berbagai kontur jalan dengan kenyamanan kabin kelas eksekutif.',
        examples: 'Toyota Fortuner, Pajero Sport',
        rate: 550000,
        seats: 7,
        transmission: 'Otomatis',
        luggage: '5 Koper',
        featured: false,
    },
];

const STEPS = [
    {
        num: '01',
        title: 'Daftar & Verifikasi',
        desc: 'Buat akun pelanggan dan unggah KTP serta SIM A aktif satu kali di halaman profil.',
    },
    {
        num: '02',
        title: 'Pilih Unit & Tanggal',
        desc: 'Bandingkan mobil, cek kalender ketersediaan, dan masukkan kode promo aktif.',
    },
    {
        num: '03',
        title: 'Bayar via DOKU',
        desc: 'Selesaikan pembayaran online dengan verifikasi otomatis tanpa kirim bukti manual.',
    },
    {
        num: '04',
        title: 'Serah Terima e-BAST',
        desc: 'Inspeksi unit bersama petugas cabang, tanda tangan digital, dan langsung berangkat.',
    },
];

const PILLARS = [
    {
        icon: Wrench,
        title: 'Perawatan Terpantau',
        desc: 'Jadwal servis rutin dan verifikasi kelayakan bengkel berjalan otomatis sebelum unit disewakan.',
    },
    {
        icon: CalendarCheck,
        title: 'Anti Bentrok Jadwal',
        desc: 'Sistem mengunci ketersediaan unit secara real-time begitu pemesanan dibuat.',
    },
    {
        icon: CreditCard,
        title: 'Harga Jujur & Rinci',
        desc: 'Tarif harian, diskon member, dan potongan voucher terlihat jelas sebelum pembayaran.',
    },
    {
        icon: ShieldCheck,
        title: 'GPS & Bantuan Cabang',
        desc: 'Seluruh armada terpantau aktif dengan tim operasional Makassar & Gowa siap membantu.',
    },
];

const FAQS = [
    {
        q: 'Apa syarat untuk menyewa mobil di MOVARA?',
        a: 'Cukup mendaftar akun pelanggan dan mengunggah foto KTP serta SIM A aktif di halaman Profil. Setelah diverifikasi tim cabang, Anda dapat langsung memesan armada kapan saja.',
    },
    {
        q: 'Apakah estimasi harga sudah transparan tanpa biaya tersembunyi?',
        a: 'Ya. Rincian tarif harian, durasi, diskon member, dan potongan kode promo tampil lengkap di halaman tagihan sebelum Anda menyelesaikan pembayaran.',
    },
    {
        q: 'Bisakah saya mengajukan perubahan jadwal sewa?',
        a: 'Bisa. Anda dapat mengajukan ubah jadwal atau pembatalan langsung dari menu Perjalanan Saya selama belum memasuki masa sewa.',
    },
    {
        q: 'Apakah tersedia diskon member atau kode promo?',
        a: 'Tersedia. Masukkan kode promo aktif langsung di panel pemesanan, dan pelanggan member Silver/Gold otomatis mendapat potongan 5% hingga 10%.',
    },
];

const DURATION_PRESETS = [1, 2, 3, 5, 7];

const MEMBER_TIERS = [
    { id: 'reguler', label: 'Reguler', discount: 0 },
    { id: 'silver', label: 'Silver (5%)', discount: 5 },
    { id: 'gold', label: 'Gold (10%)', discount: 10 },
];

export default function Welcome() {
    const { auth } = usePage<SharedData>().props;
    const { appearance, updateAppearance } = useAppearance();
    const [selectedTierId, setSelectedTierId] = useState('MPV');
    const [days, setDays] = useState(3);
    const [memberTierId, setMemberTierId] = useState('reguler');
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 40);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const isDarkActive =
        appearance === 'dark' ||
        (appearance === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const selectedTier = FLEET_TIERS.find((t) => t.id === selectedTierId) ?? FLEET_TIERS[0];
    const selectedMember = MEMBER_TIERS.find((m) => m.id === memberTierId) ?? MEMBER_TIERS[0];

    const subtotal = selectedTier.rate * days;
    const discountAmount = Math.round((subtotal * selectedMember.discount) / 100);
    const estimatedTotal = subtotal - discountAmount;

    const primaryHref = auth.user ? '/catalog' : '/register';
    const flagshipTier = FLEET_TIERS[0];
    const secondaryTiers = FLEET_TIERS.slice(1);

    return (
        <>
            <Head title="MOVARA — Rental Mobil Modern Makassar & Gowa" />

            <div className="bg-background text-foreground flex min-h-screen flex-col overflow-x-clip">
                {/* FLOATING TRANSPARENT-TO-GLASS HEADER */}
                <header
                    className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
                        scrolled
                            ? 'border-border/70 bg-background/90 text-foreground border-b backdrop-blur-xl'
                            : 'border-b border-white/10 bg-neutral-950/25 text-white backdrop-blur-xs'
                    }`}
                >
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
                        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight">
                            <div className="text-primary relative flex size-7 shrink-0 items-center justify-center">
                                <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                                <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                            </div>
                            <span className="text-base font-semibold tracking-tight">MOVARA</span>
                        </Link>

                        <nav
                            aria-label="Navigasi halaman"
                            className={`hidden items-center gap-7 text-sm font-medium md:flex ${
                                scrolled ? 'text-muted-foreground' : 'text-neutral-200'
                            }`}
                        >
                            <a href="#armada" className={scrolled ? 'hover:text-foreground transition-colors' : 'hover:text-white transition-colors'}>
                                Armada
                            </a>
                            <a href="#simulasi" className={scrolled ? 'hover:text-foreground transition-colors' : 'hover:text-white transition-colors'}>
                                Simulasi
                            </a>
                            <a href="#cara-sewa" className={scrolled ? 'hover:text-foreground transition-colors' : 'hover:text-white transition-colors'}>
                                Cara Sewa
                            </a>
                            <a href="#faq" className={scrolled ? 'hover:text-foreground transition-colors' : 'hover:text-white transition-colors'}>
                                FAQ
                            </a>
                        </nav>

                        <div className="flex items-center gap-1.5 sm:gap-2">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => updateAppearance(isDarkActive ? 'light' : 'dark')}
                                aria-label="Ganti mode terang atau gelap"
                                className={`size-10 rounded-full ${scrolled ? '' : 'text-white hover:bg-white/15 hover:text-white'}`}
                            >
                                {isDarkActive ? <Sun className="size-4" /> : <Moon className="size-4" />}
                            </Button>

                            {auth.user ? (
                                <Button asChild size="sm" className="h-10 rounded-xl px-3.5 sm:px-4">
                                    <Link href="/dashboard">
                                        Dashboard
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </Button>
                            ) : (
                                <>
                                    <Button
                                        asChild
                                        size="sm"
                                        variant="ghost"
                                        className={`hidden h-10 rounded-xl sm:inline-flex ${
                                            scrolled ? '' : 'text-white hover:bg-white/15 hover:text-white'
                                        }`}
                                    >
                                        <Link href="/login">Masuk</Link>
                                    </Button>
                                    <Button asChild size="sm" className="h-10 rounded-xl px-3.5 sm:px-4">
                                        <Link href="/register">Daftar</Link>
                                    </Button>
                                </>
                            )}

                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => setMobileMenuOpen(true)}
                                aria-label="Buka menu navigasi"
                                className={`size-10 rounded-full md:hidden ${scrolled ? '' : 'text-white hover:bg-white/15 hover:text-white'}`}
                            >
                                <Menu className="size-5" />
                            </Button>
                        </div>
                    </div>
                </header>

                {/* TRUE FULL-SCREEN 100SVH HERO (ZERO BLINK, ZERO FADE DELAY) */}
                <section className="relative flex h-svh min-h-[600px] w-full flex-col justify-between overflow-hidden bg-neutral-950 pt-16 text-neutral-50">
                    <picture className="pointer-events-none absolute inset-0 h-full w-full">
                        <source srcSet="/images/movara/hero-showroom.webp" type="image/webp" />
                        <img
                            src="/images/movara/hero-showroom.jpg"
                            alt="Showroom Armada MOVARA"
                            width={1376}
                            height={768}
                            fetchPriority="high"
                            loading="eager"
                            decoding="sync"
                            className="h-full w-full object-cover object-center opacity-80"
                        />
                    </picture>
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neutral-950/90 via-neutral-950/55 to-neutral-950/20" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-neutral-950 via-neutral-950/70 to-transparent" />

                    <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6">
                        <div className="max-w-2xl space-y-6">
                            <div className="flex items-center gap-3 text-xs font-medium tracking-widest text-neutral-300 uppercase">
                                <span className="bg-primary inline-block h-0.5 w-8 rounded-full" />
                                <span>Makassar &amp; Gowa</span>
                            </div>

                            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[60px] lg:leading-[1.05]">
                                Sewa Mobil Modern, Siap Jalan Tanpa Ribet.
                            </h1>

                            <p className="max-w-lg text-base leading-relaxed text-neutral-200 sm:text-lg">
                                Pilih armada terawat, cek kalender ketersediaan secara langsung, dan selesaikan pembayaran online dalam satu alur transparan.
                            </p>

                            <div className="flex flex-col items-stretch gap-3 pt-2 sm:flex-row sm:items-center">
                                <Button asChild size="lg" className="h-12 w-full rounded-xl px-7 text-sm font-semibold shadow-lg sm:w-auto">
                                    <Link href={primaryHref}>
                                        {auth.user ? 'Jelajahi Katalog Armada' : 'Daftar & Mulai Sewa'}
                                        <ArrowRight className="size-4" />
                                    </Link>
                                </Button>
                                <Button
                                    asChild
                                    variant="outline"
                                    size="lg"
                                    className="h-12 w-full rounded-xl border-white/30 bg-white/10 px-6 text-sm text-white backdrop-blur-md hover:bg-white/20 hover:text-white sm:w-auto"
                                >
                                    <a href="#simulasi">Hitung Perkiraan Biaya</a>
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* ARCHITECTURAL BOTTOM BAR INSIDE 100SVH */}
                    <div className="relative z-10 border-t border-white/15 bg-neutral-950/60 backdrop-blur-md">
                        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 text-xs text-neutral-200 sm:px-6">
                            <div className="grid flex-1 gap-3 sm:grid-cols-3">
                                <div className="flex items-center gap-2">
                                    <MapPin className="text-primary size-4 shrink-0" />
                                    <span>
                                        <strong className="text-white">2 Cabang Aktif</strong> • Makassar &amp; Gowa
                                    </span>
                                </div>
                                <div className="hidden items-center gap-2 sm:flex">
                                    <ShieldCheck className="text-primary size-4 shrink-0" />
                                    <span>
                                        <strong className="text-white">DOKU &amp; e-BAST</strong> • Serah terima digital
                                    </span>
                                </div>
                                <div className="hidden items-center gap-2 md:flex">
                                    <CreditCard className="text-primary size-4 shrink-0" />
                                    <span>
                                        <strong className="text-white">Mulai Rp 250.000</strong> /hari transparan
                                    </span>
                                </div>
                            </div>

                            <a
                                href="#armada"
                                aria-label="Gulir ke bagian armada"
                                className="inline-flex shrink-0 items-center gap-1.5 text-neutral-300 transition-colors hover:text-white"
                            >
                                <span className="hidden sm:inline">Jelajahi</span>
                                <ArrowDown className="size-4" />
                            </a>
                        </div>
                    </div>
                </section>

                {/* SECTION 1: ASYMMETRIC EDITORIAL FLEET SHOWCASE */}
                <section id="armada" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:py-24">
                    <FadeInUp>
                        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                            <div className="max-w-xl space-y-2">
                                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Koleksi Kelas Armada</h2>
                                <p className="text-muted-foreground text-sm leading-relaxed sm:text-base">
                                    Tiga kelas kendaraan pilihan untuk kebutuhan dalam kota, perjalanan keluarga, hingga agenda eksekutif.
                                </p>
                            </div>
                            <Button asChild variant="outline" size="sm" className="h-10 w-fit rounded-xl px-4">
                                <Link href={primaryHref}>
                                    Buka Katalog Lengkap
                                    <ArrowRight className="size-3.5" />
                                </Link>
                            </Button>
                        </div>
                    </FadeInUp>

                    {/* Flagship Horizontal Showcase Card */}
                    <FadeInUp>
                        <div className="bg-card border-primary/40 mb-6 grid overflow-hidden rounded-3xl border shadow-xs lg:grid-cols-12">
                            <div className="relative lg:col-span-7">
                                <VehicleVisual
                                    categoryCode={flagshipTier.id}
                                    alt={flagshipTier.label}
                                    className="h-60 w-full rounded-none sm:h-72 lg:h-full lg:min-h-[320px]"
                                />
                                <span className="bg-primary text-primary-foreground absolute top-4 left-4 rounded-full px-3 py-1 text-xs font-medium">
                                    Pilihan Terpopuler
                                </span>
                            </div>
                            <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-5">
                                <div className="space-y-3">
                                    <div>
                                        <h3 className="text-2xl font-semibold tracking-tight">{flagshipTier.label}</h3>
                                        <p className="text-muted-foreground text-xs">{flagshipTier.examples}</p>
                                    </div>
                                    <p className="text-muted-foreground text-sm leading-relaxed">{flagshipTier.tagline}</p>
                                    <div className="text-muted-foreground flex flex-wrap gap-2 pt-1 text-xs">
                                        <span className="bg-muted/60 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5">
                                            <Users className="size-3.5" /> {flagshipTier.seats} Kursi
                                        </span>
                                        <span className="bg-muted/60 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5">
                                            <SlidersHorizontal className="size-3.5" /> {flagshipTier.transmission}
                                        </span>
                                        <span className="bg-muted/60 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5">
                                            <Luggage className="size-3.5" /> {flagshipTier.luggage}
                                        </span>
                                    </div>
                                </div>

                                <div className="border-border flex flex-wrap items-center justify-between gap-4 border-t pt-5">
                                    <div>
                                        <span className="text-muted-foreground block text-xs">Tarif harian mulai</span>
                                        <span className="text-2xl font-semibold tabular-nums">
                                            Rp {flagshipTier.rate.toLocaleString('id-ID')}
                                            <span className="text-muted-foreground text-xs font-normal"> /hari</span>
                                        </span>
                                    </div>
                                    <Button
                                        className="h-11 rounded-xl px-5"
                                        onClick={() => {
                                            setSelectedTierId(flagshipTier.id);
                                            document.getElementById('simulasi')?.scrollIntoView({ behavior: 'smooth' });
                                        }}
                                    >
                                        Hitung Biaya
                                        <ArrowRight className="size-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </FadeInUp>

                    {/* Two Secondary Tiers Side-by-Side */}
                    <div className="grid gap-6 md:grid-cols-2">
                        {secondaryTiers.map((tier, idx) => (
                            <FadeInUp key={tier.id} delay={idx * 0.06}>
                                <div className="bg-card border-border flex h-full flex-col justify-between overflow-hidden rounded-3xl border transition-shadow hover:shadow-md">
                                    <div>
                                        <VehicleVisual categoryCode={tier.id} alt={tier.label} className="h-52 w-full rounded-none" />
                                        <div className="space-y-3 p-6">
                                            <div>
                                                <h3 className="text-xl font-semibold tracking-tight">{tier.label}</h3>
                                                <p className="text-muted-foreground text-xs">{tier.examples}</p>
                                            </div>
                                            <p className="text-muted-foreground text-sm leading-relaxed">{tier.tagline}</p>
                                            <div className="text-muted-foreground flex flex-wrap gap-2 pt-1 text-xs">
                                                <span className="bg-muted/60 inline-flex items-center gap-1 rounded-lg px-2.5 py-1">
                                                    <Users className="size-3.5" /> {tier.seats} Kursi
                                                </span>
                                                <span className="bg-muted/60 inline-flex items-center gap-1 rounded-lg px-2.5 py-1">
                                                    <SlidersHorizontal className="size-3.5" /> {tier.transmission}
                                                </span>
                                                <span className="bg-muted/60 inline-flex items-center gap-1 rounded-lg px-2.5 py-1">
                                                    <Luggage className="size-3.5" /> {tier.luggage}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="border-border flex items-center justify-between border-t px-6 py-4">
                                        <div>
                                            <span className="text-muted-foreground block text-xs">Mulai dari</span>
                                            <span className="text-lg font-semibold tabular-nums">
                                                Rp {tier.rate.toLocaleString('id-ID')}
                                                <span className="text-muted-foreground text-xs font-normal"> /hari</span>
                                            </span>
                                        </div>
                                        <Button
                                            variant="outline"
                                            className="h-10 rounded-xl"
                                            onClick={() => {
                                                setSelectedTierId(tier.id);
                                                document.getElementById('simulasi')?.scrollIntoView({ behavior: 'smooth' });
                                            }}
                                        >
                                            Hitung Biaya
                                        </Button>
                                    </div>
                                </div>
                            </FadeInUp>
                        ))}
                    </div>
                </section>

                {/* SECTION 2: FULL-BLEED WARM BAND — SIMULASI BIAYA */}
                <section id="simulasi" className="border-border bg-muted/35 scroll-mt-16 border-y py-16 lg:py-24">
                    <div className="mx-auto max-w-6xl px-4 sm:px-6">
                        <FadeInUp>
                            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                                <div className="space-y-6 lg:col-span-7">
                                    <div className="space-y-2">
                                        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hitung Perkiraan Biaya Sewa</h2>
                                        <p className="text-muted-foreground text-sm sm:text-base">
                                            Pilih kelas kendaraan, lama pemakaian, dan tingkat keanggotaan untuk melihat rincian transparan sebelum memesan.
                                        </p>
                                    </div>

                                    <div className="space-y-5">
                                        <div className="space-y-2">
                                            <div className="text-xs font-medium text-muted-foreground">Kelas Kendaraan</div>
                                            <div className="grid gap-2.5 sm:grid-cols-3">
                                                {FLEET_TIERS.map((tier) => (
                                                    <button
                                                        key={tier.id}
                                                        type="button"
                                                        onClick={() => setSelectedTierId(tier.id)}
                                                        className={`bg-card min-h-14 rounded-2xl border p-3.5 text-left transition-colors ${
                                                            selectedTierId === tier.id
                                                                ? 'border-primary ring-primary/20 text-foreground ring-1'
                                                                : 'border-border text-muted-foreground hover:border-foreground/30'
                                                        }`}
                                                    >
                                                        <div className="text-sm font-semibold">{tier.label}</div>
                                                        <div className="text-xs tabular-nums">Rp {tier.rate.toLocaleString('id-ID')}/hari</div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div className="space-y-2">
                                                <div className="text-xs font-medium text-muted-foreground">Durasi Sewa</div>
                                                <div className="flex flex-wrap gap-2">
                                                    {DURATION_PRESETS.map((d) => (
                                                        <button
                                                            key={d}
                                                            type="button"
                                                            onClick={() => setDays(d)}
                                                            className={`min-h-11 rounded-xl border px-4 py-2 text-xs font-medium tabular-nums transition-colors ${
                                                                days === d
                                                                    ? 'border-primary bg-primary text-primary-foreground'
                                                                    : 'bg-card border-border text-muted-foreground hover:text-foreground'
                                                            }`}
                                                        >
                                                            {d} Hari
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <div className="text-xs font-medium text-muted-foreground">Tingkat Member</div>
                                                <div className="flex flex-wrap gap-2">
                                                    {MEMBER_TIERS.map((m) => (
                                                        <button
                                                            key={m.id}
                                                            type="button"
                                                            onClick={() => setMemberTierId(m.id)}
                                                            className={`min-h-11 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                                                memberTierId === m.id
                                                                    ? 'border-primary bg-primary text-primary-foreground'
                                                                    : 'bg-card border-border text-muted-foreground hover:text-foreground'
                                                            }`}
                                                        >
                                                            {m.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-card space-y-5 rounded-3xl border p-6 shadow-sm sm:p-7 lg:col-span-5">
                                    <div className="space-y-1 border-b pb-4">
                                        <div className="text-muted-foreground text-xs">Ringkasan Estimasi</div>
                                        <div className="text-xl font-semibold">{selectedTier.label}</div>
                                        <div className="text-muted-foreground text-xs">{selectedTier.examples}</div>
                                    </div>

                                    <div className="space-y-2.5 text-sm tabular-nums">
                                        <div className="flex justify-between">
                                            <span className="text-muted-foreground">
                                                {days} hari × Rp {selectedTier.rate.toLocaleString('id-ID')}
                                            </span>
                                            <span>Rp {subtotal.toLocaleString('id-ID')}</span>
                                        </div>
                                        {discountAmount > 0 && (
                                            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                                <span>Diskon Member ({selectedMember.discount}%)</span>
                                                <span>- Rp {discountAmount.toLocaleString('id-ID')}</span>
                                            </div>
                                        )}
                                        <div className="flex items-baseline justify-between border-t pt-3.5">
                                            <span className="font-semibold">Perkiraan Total</span>
                                            <span className="text-2xl font-semibold tracking-tight">
                                                Rp {estimatedTotal.toLocaleString('id-ID')}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="space-y-2.5 pt-1">
                                        <Button asChild size="lg" className="h-12 w-full rounded-xl font-semibold">
                                            <Link href={auth.user ? `/catalog?days=${days}` : '/register'}>
                                                {auth.user ? 'Lanjut Pilih Unit di Katalog' : 'Daftar & Pesan Sekarang'}
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                        <Button asChild variant="outline" className="h-11 w-full rounded-xl">
                                            <a
                                                href={buildWhatsAppUrl(
                                                    `Halo MOVARA, saya ingin menanyakan ketersediaan ${selectedTier.label} untuk sewa ${days} hari.`,
                                                )}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                <MessageCircle className="size-4 text-emerald-600" />
                                                Konsultasi via WhatsApp
                                            </a>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </FadeInUp>
                    </div>
                </section>

                {/* SECTION 3: HORIZONTAL 4-STEP EDITORIAL TIMELINE */}
                <section id="cara-sewa" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:py-24">
                    <FadeInUp>
                        <div className="mb-10 max-w-xl space-y-2">
                            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Empat Langkah Menuju Perjalanan</h2>
                            <p className="text-muted-foreground text-sm sm:text-base">
                                Alur pemesanan yang ringkas dari ponsel hingga serah terima kunci di cabang.
                            </p>
                        </div>

                        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                            {STEPS.map((step) => (
                                <div key={step.num} className="border-border space-y-3 border-t-2 pt-5">
                                    <span className="text-primary font-mono text-sm font-bold">{step.num}</span>
                                    <h3 className="text-base font-semibold">{step.title}</h3>
                                    <p className="text-muted-foreground text-sm leading-relaxed">{step.desc}</p>
                                </div>
                            ))}
                        </div>
                    </FadeInUp>
                </section>

                {/* SECTION 4: BALANCED SPLIT — PILLARS + FAQ */}
                <section id="faq" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pb-16 sm:px-6 lg:pb-24">
                    <div className="grid gap-10 lg:grid-cols-12">
                        <FadeInUp className="space-y-6 lg:col-span-5">
                            <div className="space-y-2">
                                <h2 className="text-2xl font-semibold tracking-tight">Standar Layanan MOVARA</h2>
                                <p className="text-muted-foreground text-sm leading-relaxed">
                                    Operasional terintegrasi untuk menjaga ketepatan jadwal, kenyamanan unit, dan keamanan transaksi.
                                </p>
                            </div>
                            <div className="space-y-4">
                                {PILLARS.map((p) => (
                                    <div key={p.title} className="flex items-start gap-3.5">
                                        <div className="bg-primary/10 text-primary mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl">
                                            <p.icon className="size-4" />
                                        </div>
                                        <div className="space-y-0.5">
                                            <h3 className="text-sm font-semibold">{p.title}</h3>
                                            <p className="text-muted-foreground text-xs leading-relaxed">{p.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </FadeInUp>

                        <FadeInUp delay={0.06} className="space-y-5 lg:col-span-7">
                            <div className="space-y-1">
                                <h2 className="text-2xl font-semibold tracking-tight">Pertanyaan Umum</h2>
                                <p className="text-muted-foreground text-sm">Jawaban cepat sebelum Anda melakukan pemesanan pertama.</p>
                            </div>

                            <div className="divide-y overflow-hidden rounded-2xl border bg-card">
                                {FAQS.map((item, idx) => {
                                    const isOpen = openFaq === idx;
                                    return (
                                        <div key={item.q}>
                                            <button
                                                type="button"
                                                onClick={() => setOpenFaq(isOpen ? null : idx)}
                                                className="hover:bg-muted/40 flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium transition-colors"
                                            >
                                                <span>{item.q}</span>
                                                <ChevronDown
                                                    className={`text-muted-foreground size-4 shrink-0 transition-transform duration-200 ${
                                                        isOpen ? 'rotate-180' : ''
                                                    }`}
                                                />
                                            </button>
                                            <AnimatePresence initial={false}>
                                                {isOpen && (
                                                    <motion.div
                                                        initial={{ height: 0, opacity: 0 }}
                                                        animate={{ height: 'auto', opacity: 1 }}
                                                        exit={{ height: 0, opacity: 0 }}
                                                        transition={{ duration: 0.2, ease: MOVARA_EASE }}
                                                        className="overflow-hidden"
                                                    >
                                                        <p className="text-muted-foreground px-5 pb-4 text-xs leading-relaxed">{item.a}</p>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    );
                                })}
                            </div>
                        </FadeInUp>
                    </div>
                </section>

                {/* SECTION 5: CLOSING BANNER */}
                <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:pb-24">
                    <FadeInUp>
                        <div className="rounded-3xl bg-neutral-950 px-6 py-12 text-neutral-50 sm:px-12 sm:py-14">
                            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                                <div className="max-w-xl space-y-2">
                                    <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                                        Siap Memulai Perjalanan Anda Hari Ini?
                                    </h2>
                                    <p className="text-sm leading-relaxed text-neutral-300">
                                        Daftar gratis, verifikasi KTP &amp; SIM satu kali, dan pesan mobil langsung dari cabang Makassar atau Gowa.
                                    </p>
                                </div>
                                <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                                    <Button asChild size="lg" className="h-12 w-full rounded-xl px-6 font-semibold sm:w-auto">
                                        <Link href={primaryHref}>
                                            {auth.user ? 'Buka Katalog Armada' : 'Daftar Sekarang'}
                                            <ArrowRight className="size-4" />
                                        </Link>
                                    </Button>
                                    <Button
                                        asChild
                                        size="lg"
                                        variant="outline"
                                        className="h-12 w-full rounded-xl border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white sm:w-auto"
                                    >
                                        <a
                                            href={buildWhatsAppUrl('Halo MOVARA, saya ingin menanyakan informasi penyewaan mobil.')}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <MessageCircle className="size-4" />
                                            WhatsApp CS
                                        </a>
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </FadeInUp>
                </section>

                {/* FOOTER */}
                <footer className="border-border border-t pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                    <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-center text-xs sm:flex-row sm:px-6 sm:text-left">
                        <div className="flex items-center gap-2 font-medium text-foreground">
                            <span>MOVARA</span>
                            <span className="text-muted-foreground font-normal">• Cabang Makassar &amp; Gowa</span>
                        </div>
                        <div>© {new Date().getFullYear()} MOVARA — Vehicle Rental Management System.</div>
                    </div>
                </footer>

                {/* MOBILE NAVIGATION SHEET */}
                <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                    <SheetContent side="right" className="w-72">
                        <SheetHeader>
                            <SheetTitle className="text-primary">MOVARA</SheetTitle>
                            <SheetDescription>Rental Mobil Makassar &amp; Gowa</SheetDescription>
                        </SheetHeader>
                        <div className="mt-5 flex flex-col gap-1 px-2">
                            {[
                                { href: '#armada', label: 'Koleksi Armada' },
                                { href: '#simulasi', label: 'Simulasi Harga' },
                                { href: '#cara-sewa', label: 'Cara Sewa' },
                                { href: '#faq', label: 'Pertanyaan Umum' },
                            ].map((nav) => (
                                <a
                                    key={nav.href}
                                    href={nav.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className="hover:bg-muted flex min-h-11 items-center rounded-xl px-3 text-sm font-medium"
                                >
                                    {nav.label}
                                </a>
                            ))}
                            <div className="bg-border my-3 h-px" />
                            {auth.user ? (
                                <Button asChild className="h-11 w-full rounded-xl">
                                    <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)}>
                                        Buka Dashboard
                                    </Link>
                                </Button>
                            ) : (
                                <div className="flex flex-col gap-2">
                                    <Button asChild className="h-11 w-full rounded-xl">
                                        <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
                                            Daftar Gratis
                                        </Link>
                                    </Button>
                                    <Button asChild variant="outline" className="h-11 w-full rounded-xl">
                                        <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                                            Masuk Akun
                                        </Link>
                                    </Button>
                                </div>
                            )}
                        </div>
                    </SheetContent>
                </Sheet>
            </div>
        </>
    );
}
