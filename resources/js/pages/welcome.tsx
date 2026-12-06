import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { FadeInUp, MOVARA_EASE, StaggerContainer, StaggerItem } from '@/components/motion-primitives';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAppearance } from '@/hooks/use-appearance';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import {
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
import { useRef, useState } from 'react';

const FLEET_TIERS = [
    {
        id: 'CITY',
        label: 'City Car',
        tagline: 'Lincah dan hemat bahan bakar untuk mobilitas harian di dalam kota.',
        examples: 'Honda Brio, Suzuki Ignis',
        rate: 250000,
        seats: 5,
        transmission: 'Otomatis / Manual',
        luggage: '2 Koper',
        featured: false,
    },
    {
        id: 'MPV',
        label: 'MPV Keluarga',
        tagline: 'Kabin lega dan nyaman untuk perjalanan keluarga maupun dinas luar kota.',
        examples: 'Toyota Avanza, Mitsubishi Xpander, Daihatsu Xenia',
        rate: 350000,
        seats: 7,
        transmission: 'Otomatis / Manual',
        luggage: '4 Koper',
        featured: true,
    },
    {
        id: 'SUV',
        label: 'SUV Eksekutif',
        tagline: 'Tangguh di berbagai medan dengan kenyamanan dan prestise maksimal.',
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
        title: 'Daftar & Verifikasi Sekali Saja',
        desc: 'Buat akun pelanggan dalam hitungan detik, lalu unggah KTP dan SIM A aktif pada halaman profil.',
    },
    {
        num: '02',
        title: 'Pilih Unit & Cek Kalender Kosong',
        desc: 'Bandingkan armada, lihat kalender ketersediaan unit secara langsung, dan masukkan kode promo.',
    },
    {
        num: '03',
        title: 'Bayar Aman via DOKU Checkout',
        desc: 'Selesaikan pembayaran online dengan verifikasi otomatis tanpa perlu kirim bukti transfer manual.',
    },
    {
        num: '04',
        title: 'Serah Terima Digital & Berangkat',
        desc: 'Inspeksi unit bersama petugas cabang, tanda tangan e-BAST di layar, dan kunci siap diserahkan.',
    },
];

const GUARANTEES = [
    {
        icon: Wrench,
        title: 'Armada Terpantau & Terawat',
        desc: 'Setiap unit melewati jadwal servis berkala dan verifikasi kelayakan sebelum kembali disewakan.',
    },
    {
        icon: CalendarCheck,
        title: 'Jadwal Terkunci Otomatis',
        desc: 'Sistem mengunci unit pilihan Anda begitu pesanan dibuat sehingga bebas bentrok jadwal.',
    },
    {
        icon: CreditCard,
        title: 'Harga Transparan Sejak Awal',
        desc: 'Tarif harian, diskon member, dan potongan voucher tampil rinci sebelum Anda membayar.',
    },
    {
        icon: ShieldCheck,
        title: 'Keamanan GPS & Dukungan Cabang',
        desc: 'Seluruh unit dilengkapi pelacak aktif dengan tim operasional cabang Makassar & Gowa siap membantu.',
    },
];

const FAQS = [
    {
        q: 'Apa syarat utama untuk menyewa mobil di MOVARA?',
        a: 'Cukup daftar akun pelanggan dan unggah foto KTP serta SIM A aktif di halaman Profil. Setelah diverifikasi tim cabang, Anda dapat langsung memesan armada kapan saja.',
    },
    {
        q: 'Apakah total biaya di kalkulator sudah final tanpa biaya tersembunyi?',
        a: 'Ya. Rincian tarif harian, durasi sewa, diskon member, dan potongan kode promo ditampilkan transparan pada halaman tagihan sebelum Anda melakukan pembayaran.',
    },
    {
        q: 'Bagaimana jika rencana perjalanan berubah dan saya perlu ubah jadwal?',
        a: 'Anda dapat mengajukan perubahan jadwal atau pembatalan langsung dari menu Perjalanan Saya selama belum memasuki masa sewa.',
    },
    {
        q: 'Apakah tersedia kode promo atau diskon pelanggan tetap?',
        a: 'Tersedia. Anda dapat memasukkan kode promo aktif langsung di panel pemesanan, dan pelanggan member Silver/Gold otomatis memperoleh potongan 5% hingga 10%.',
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

    const heroRef = useRef<HTMLElement>(null);
    const { scrollYProgress } = useScroll({
        target: heroRef,
        offset: ['start start', 'end start'],
    });
    const heroImageY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);
    const heroImageScale = useTransform(scrollYProgress, [0, 1], [1, 1.07]);

    const isDarkActive =
        appearance === 'dark' ||
        (appearance === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const selectedTier = FLEET_TIERS.find((t) => t.id === selectedTierId) ?? FLEET_TIERS[1];
    const selectedMember = MEMBER_TIERS.find((m) => m.id === memberTierId) ?? MEMBER_TIERS[0];

    const subtotal = selectedTier.rate * days;
    const discountAmount = Math.round((subtotal * selectedMember.discount) / 100);
    const estimatedTotal = subtotal - discountAmount;

    const primaryHref = auth.user ? '/catalog' : '/register';

    return (
        <>
            <Head title="MOVARA — Rental Mobil Modern Makassar & Gowa" />

            <div className="bg-background text-foreground flex min-h-screen flex-col overflow-x-clip">
                {/* HEADER */}
                <header className="border-border/70 bg-background/85 sticky top-0 z-50 border-b backdrop-blur-xl">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
                        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight">
                            <div className="text-primary relative flex size-7 shrink-0 items-center justify-center">
                                <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                                <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                            </div>
                            <span className="text-base font-semibold tracking-tight">MOVARA</span>
                        </Link>

                        <nav aria-label="Navigasi halaman" className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
                            <a href="#armada" className="hover:text-foreground transition-colors">
                                Armada
                            </a>
                            <a href="#simulasi" className="hover:text-foreground transition-colors">
                                Simulasi Harga
                            </a>
                            <a href="#cara-sewa" className="hover:text-foreground transition-colors">
                                Cara Sewa
                            </a>
                            <a href="#faq" className="hover:text-foreground transition-colors">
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
                                className="size-10 rounded-full"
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
                                    <Button asChild size="sm" variant="ghost" className="hidden h-10 rounded-xl sm:inline-flex">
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
                                className="size-10 rounded-full md:hidden"
                            >
                                <Menu className="size-5" />
                            </Button>
                        </div>
                    </div>
                </header>

                {/* EDITORIAL CINEMATIC HERO */}
                <section
                    ref={heroRef}
                    className="relative flex min-h-[calc(100svh-4rem)] w-full flex-col justify-between overflow-hidden bg-neutral-950 text-neutral-50"
                >
                    <motion.img
                        src="/images/movara/hero-showroom.jpg"
                        alt="Showroom Armada MOVARA"
                        style={{ y: heroImageY, scale: heroImageScale }}
                        initial={{ opacity: 0, scale: 1.05 }}
                        animate={{ opacity: 0.78, scale: 1 }}
                        transition={{ duration: 1.0, ease: MOVARA_EASE }}
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center will-change-transform"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neutral-950/92 via-neutral-950/60 to-neutral-950/20" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-neutral-950 via-neutral-950/60 to-transparent" />

                    <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-16 sm:px-6 lg:py-24">
                        <StaggerContainer inView={false} staggerDelay={0.09} delayChildren={0.08} className="max-w-xl space-y-6">
                            <StaggerItem y={18}>
                                <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[56px] lg:leading-[1.06]">
                                    Sewa Mobil Tanpa Ribet, Siap Jalan dari Cabang Terdekat.
                                </h1>
                            </StaggerItem>

                            <StaggerItem y={16}>
                                <p className="max-w-lg text-base leading-relaxed text-neutral-200 sm:text-lg">
                                    Pilih unit terawat, lihat kalender ketersediaan secara langsung, dan bayar online dalam satu alur transparan untuk perjalanan bisnis maupun keluarga.
                                </p>
                            </StaggerItem>

                            <StaggerItem y={14}>
                                <div className="flex flex-col items-stretch gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
                                    <Button asChild size="lg" className="h-12 w-full rounded-xl px-6 text-sm font-semibold shadow-lg sm:w-auto">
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
                            </StaggerItem>
                        </StaggerContainer>
                    </div>

                    {/* BOTTOM EDITORIAL FACT STRIP */}
                    <div className="relative z-10 border-t border-white/10 bg-neutral-950/65 backdrop-blur-md">
                        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-4 text-xs text-neutral-200 sm:grid-cols-3 sm:px-6">
                            <div className="flex items-center gap-2.5">
                                <MapPin className="text-primary size-4 shrink-0" />
                                <span>
                                    <strong className="text-white">Cabang Makassar &amp; Gowa</strong> — Ambil atau kembalikan lintas cabang
                                </span>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <ShieldCheck className="text-primary size-4 shrink-0" />
                                <span>
                                    <strong className="text-white">DOKU Checkout &amp; e-BAST</strong> — Pembayaran &amp; serah terima digital
                                </span>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <CreditCard className="text-primary size-4 shrink-0" />
                                <span>
                                    <strong className="text-white">Mulai Rp 250.000 /hari</strong> — Transparan tanpa biaya tersembunyi
                                </span>
                            </div>
                        </div>
                    </div>
                </section>

                <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-4 py-16 sm:px-6 lg:py-24">
                    {/* SECTION 1: PILIHAN ARMADA */}
                    <section id="armada" className="scroll-mt-24 space-y-8">
                        <FadeInUp>
                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                                <div className="max-w-xl space-y-2">
                                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Pilihan Kelas Armada</h2>
                                    <p className="text-muted-foreground text-sm leading-relaxed sm:text-base">
                                        Setiap kelas disiapkan bersih, terawat berkala, dan dapat dibandingkan langsung di katalog sebelum Anda memesan.
                                    </p>
                                </div>
                                <Button asChild variant="outline" size="sm" className="w-fit rounded-xl">
                                    <Link href={primaryHref}>
                                        Lihat Semua Unit
                                        <ArrowRight className="size-3.5" />
                                    </Link>
                                </Button>
                            </div>
                        </FadeInUp>

                        <div className="grid gap-6 md:grid-cols-3">
                            {FLEET_TIERS.map((tier, idx) => (
                                <FadeInUp key={tier.id} delay={idx * 0.06}>
                                    <div
                                        className={`bg-card flex h-full flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                                            tier.featured ? 'border-primary/50 ring-primary/15 ring-1' : 'border-border'
                                        }`}
                                    >
                                        <div>
                                            <div className="relative">
                                                <VehicleVisual categoryCode={tier.id} brand={tier.label} model={tier.examples} className="h-48 w-full rounded-none" />
                                                {tier.featured && (
                                                    <span className="bg-primary text-primary-foreground absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                                                        Paling Diminati
                                                    </span>
                                                )}
                                            </div>

                                            <div className="space-y-3 p-5">
                                                <div>
                                                    <h3 className="text-lg font-semibold tracking-tight">{tier.label}</h3>
                                                    <p className="text-muted-foreground text-xs">{tier.examples}</p>
                                                </div>
                                                <p className="text-muted-foreground text-xs leading-relaxed">{tier.tagline}</p>

                                                <div className="text-muted-foreground flex flex-wrap gap-2 pt-1 text-[11px]">
                                                    <span className="bg-muted/60 inline-flex items-center gap-1 rounded-lg px-2 py-1">
                                                        <Users className="size-3" /> {tier.seats} Kursi
                                                    </span>
                                                    <span className="bg-muted/60 inline-flex items-center gap-1 rounded-lg px-2 py-1">
                                                        <SlidersHorizontal className="size-3" /> {tier.transmission}
                                                    </span>
                                                    <span className="bg-muted/60 inline-flex items-center gap-1 rounded-lg px-2 py-1">
                                                        <Luggage className="size-3" /> {tier.luggage}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="border-border flex items-center justify-between border-t px-5 py-4">
                                            <div>
                                                <span className="text-muted-foreground block text-[11px]">Mulai dari</span>
                                                <span className="text-lg font-semibold tabular-nums">
                                                    Rp {tier.rate.toLocaleString('id-ID')}
                                                    <span className="text-muted-foreground text-xs font-normal"> /hari</span>
                                                </span>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant={tier.featured ? 'default' : 'outline'}
                                                className="rounded-xl"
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

                    {/* SECTION 2: SIMULASI BIAYA INTERAKTIF */}
                    <section id="simulasi" className="scroll-mt-24">
                        <FadeInUp>
                            <div className="bg-card grid gap-8 rounded-3xl border p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
                                <div className="space-y-6 lg:col-span-7">
                                    <div className="space-y-1.5">
                                        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hitung Perkiraan Biaya Sewa</h2>
                                        <p className="text-muted-foreground text-sm">
                                            Sesuaikan kelas kendaraan, lama pemakaian, dan tingkat keanggotaan untuk melihat estimasi transparan sebelum memesan.
                                        </p>
                                    </div>

                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <div className="text-xs font-medium text-muted-foreground">Kelas Kendaraan</div>
                                            <div className="grid gap-2 sm:grid-cols-3">
                                                {FLEET_TIERS.map((tier) => (
                                                    <button
                                                        key={tier.id}
                                                        type="button"
                                                        onClick={() => setSelectedTierId(tier.id)}
                                                        className={`rounded-xl border p-3 text-left transition-colors ${
                                                            selectedTierId === tier.id
                                                                ? 'border-primary bg-primary/5 text-foreground'
                                                                : 'border-border text-muted-foreground hover:bg-muted/50'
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
                                                <div className="flex flex-wrap gap-1.5">
                                                    {DURATION_PRESETS.map((d) => (
                                                        <button
                                                            key={d}
                                                            type="button"
                                                            onClick={() => setDays(d)}
                                                            className={`min-h-11 rounded-xl border px-3.5 py-2 text-xs font-medium tabular-nums transition-colors ${
                                                                days === d
                                                                    ? 'border-primary bg-primary text-primary-foreground'
                                                                    : 'border-border text-muted-foreground hover:bg-muted'
                                                            }`}
                                                        >
                                                            {d} Hari
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <div className="text-xs font-medium text-muted-foreground">Tingkat Member</div>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {MEMBER_TIERS.map((m) => (
                                                        <button
                                                            key={m.id}
                                                            type="button"
                                                            onClick={() => setMemberTierId(m.id)}
                                                            className={`min-h-11 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                                                                memberTierId === m.id
                                                                    ? 'border-primary bg-primary text-primary-foreground'
                                                                    : 'border-border text-muted-foreground hover:bg-muted'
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

                                <div className="metric-card-surface space-y-5 rounded-2xl border p-6 lg:col-span-5">
                                    <div className="space-y-1 border-b pb-4">
                                        <div className="text-muted-foreground text-xs">Ringkasan Estimasi</div>
                                        <div className="text-lg font-semibold">{selectedTier.label}</div>
                                        <div className="text-muted-foreground text-xs">{selectedTier.examples}</div>
                                    </div>

                                    <div className="space-y-2 text-sm tabular-nums">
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
                                        <div className="flex items-baseline justify-between border-t pt-3">
                                            <span className="font-semibold">Perkiraan Total</span>
                                            <span className="text-2xl font-semibold tracking-tight">
                                                Rp {estimatedTotal.toLocaleString('id-ID')}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="space-y-2 pt-1">
                                        <Button asChild size="lg" className="h-11 w-full rounded-xl">
                                            <Link href={auth.user ? `/catalog?days=${days}` : '/register'}>
                                                {auth.user ? 'Lanjut Pilih Unit di Katalog' : 'Daftar & Pesan Sekarang'}
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </Button>
                                        <Button asChild size="sm" variant="outline" className="h-10 w-full rounded-xl">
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
                    </section>

                    {/* SECTION 3: ALUR SEWA & STANDAR LAYANAN (ASYMMETRIC SPLIT) */}
                    <section id="cara-sewa" className="scroll-mt-24 grid gap-10 lg:grid-cols-12">
                        <FadeInUp className="space-y-6 lg:col-span-6">
                            <div className="space-y-2">
                                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Cara Sewa di MOVARA</h2>
                                <p className="text-muted-foreground text-sm leading-relaxed">
                                    Empat langkah ringkas dari pendaftaran hingga mengambil kunci di cabang.
                                </p>
                            </div>

                            <div className="divide-y rounded-2xl border bg-card">
                                {STEPS.map((step) => (
                                    <div key={step.num} className="flex items-start gap-4 p-5">
                                        <span className="text-primary font-mono text-sm font-bold">{step.num}</span>
                                        <div className="space-y-1">
                                            <h3 className="text-sm font-semibold">{step.title}</h3>
                                            <p className="text-muted-foreground text-xs leading-relaxed">{step.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </FadeInUp>

                        <FadeInUp delay={0.08} className="space-y-6 lg:col-span-6">
                            <div className="space-y-2">
                                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Standar Operasional Kami</h2>
                                <p className="text-muted-foreground text-sm leading-relaxed">
                                    Setiap perjalanan didukung sistem operasional terpadu antara pelanggan, meja cabang, keuangan, dan bengkel.
                                </p>
                            </div>

                            <div className="grid gap-3.5 sm:grid-cols-2">
                                {GUARANTEES.map((g) => (
                                    <div key={g.title} className="metric-card-surface space-y-2.5 rounded-2xl border p-5">
                                        <div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-xl">
                                            <g.icon className="size-4" />
                                        </div>
                                        <h3 className="text-sm font-semibold">{g.title}</h3>
                                        <p className="text-muted-foreground text-xs leading-relaxed">{g.desc}</p>
                                    </div>
                                ))}
                            </div>
                        </FadeInUp>
                    </section>

                    {/* SECTION 4: FAQ */}
                    <section id="faq" className="mx-auto w-full max-w-3xl scroll-mt-24 space-y-6">
                        <FadeInUp>
                            <div className="space-y-1.5 text-center">
                                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Pertanyaan yang Sering Diajukan</h2>
                                <p className="text-muted-foreground text-sm">Informasi penting seputar syarat sewa, pembayaran, dan perubahan jadwal.</p>
                            </div>
                        </FadeInUp>

                        <div className="divide-y overflow-hidden rounded-2xl border bg-card">
                            {FAQS.map((item, idx) => {
                                const isOpen = openFaq === idx;
                                return (
                                    <div key={item.q}>
                                        <button
                                            type="button"
                                            onClick={() => setOpenFaq(isOpen ? null : idx)}
                                            className="hover:bg-muted/40 flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium transition-colors"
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
                                                    transition={{ duration: 0.22, ease: MOVARA_EASE }}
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
                    </section>

                    {/* SECTION 5: CLOSING EDITORIAL CTA */}
                    <FadeInUp>
                        <section className="relative overflow-hidden rounded-3xl bg-neutral-950 px-6 py-12 text-neutral-50 sm:px-12 sm:py-14">
                            <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                                <div className="max-w-xl space-y-2">
                                    <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                                        Siap Memulai Perjalanan Anda Hari Ini?
                                    </h2>
                                    <p className="text-sm leading-relaxed text-neutral-300">
                                        Buat akun pelanggan secara gratis, verifikasi dokumen sekali saja, dan nikmati kemudahan pesan mobil di cabang Makassar &amp; Gowa.
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-3">
                                    <Button asChild size="lg" className="h-11 rounded-xl px-6 font-semibold">
                                        <Link href={primaryHref}>
                                            {auth.user ? 'Buka Katalog Armada' : 'Daftar Sekarang'}
                                            <ArrowRight className="size-4" />
                                        </Link>
                                    </Button>
                                    <Button
                                        asChild
                                        size="lg"
                                        variant="outline"
                                        className="h-11 rounded-xl border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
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
                        </section>
                    </FadeInUp>
                </main>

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
                                { href: '#armada', label: 'Pilihan Armada' },
                                { href: '#simulasi', label: 'Simulasi Harga' },
                                { href: '#cara-sewa', label: 'Cara Sewa' },
                                { href: '#faq', label: 'Pertanyaan Umum (FAQ)' },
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
