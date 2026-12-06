import { AvailabilityCalendar, type BookedRange } from '@/components/availability-calendar';
import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { FlashBanner } from '@/components/flash-banner';
import InputError from '@/components/input-error';
import { FadeInUp, MOVARA_EASE } from '@/components/motion-primitives';
import { StatusBadge } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Award,
    Calendar,
    CheckCircle2,
    Gauge,
    MapPin,
    MessageCircle,
    Palette,
    ShieldCheck,
    SlidersHorizontal,
    Sparkles,
    Star,
    Users,
    Wrench,
} from 'lucide-react';
import { useMemo, useState } from 'react';

interface VehicleDetail {
    id: number;
    vehicle_code: string;
    plate_number: string;
    brand: string;
    model: string;
    year: number;
    type: string;
    transmission: string;
    seat_capacity: number;
    color: string;
    odometer_km: number;
    status: string;
    condition: string;
    branch_id: number;
    branch_name: string;
    branch_address: string | null;
    category_id: number;
    category_code: string;
    category_name: string;
    category_description: string | null;
    daily_rate: number;
    avg_rating?: number | null;
    review_count?: number;
}

interface VehicleReviewItem {
    id: number;
    customer_name: string;
    rating: number;
    review_text: string | null;
    created_at: string | null;
}

interface RelatedVehicle {
    id: number;
    brand: string;
    model: string;
    year: number;
    transmission: string;
    seat_capacity: number;
    status: string;
    branch_name: string;
    category_code: string;
    category_name: string;
    daily_rate: number;
}

interface BranchOption {
    id: number;
    code: string;
    name: string;
}

function toDatetimeLocal(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatTransmission(value?: string): string {
    const v = (value ?? '').toLowerCase();
    if (v === 'automatic') return 'Otomatis';
    if (v === 'manual') return 'Manual';
    return value || 'Otomatis';
}

function formatCondition(value?: string): string {
    const v = (value ?? '').toLowerCase();
    if (v === 'good') return 'Prima';
    if (v === 'minor_damage') return 'Perawatan Ringan';
    if (v === 'major_damage') return 'Perlu Perbaikan';
    return value ? value.replace(/_/g, ' ') : 'Prima';
}

export default function CatalogShow({
    vehicle,
    bookedRanges = [],
    reviews = [],
    relatedVehicles,
    branches,
    customerContext,
}: {
    vehicle: VehicleDetail;
    bookedRanges?: BookedRange[];
    reviews?: VehicleReviewItem[];
    relatedVehicles: RelatedVehicle[];
    branches: BranchOption[];
    customerContext: {
        customer_id: number | null;
        verification_status: string;
        membership_name: string;
        membership_discount: number;
    };
}) {
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const initialDays = Math.min(14, Math.max(1, Number(urlParams?.get('days') ?? 3) || 3));

    const defaultStart = useMemo(() => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        d.setHours(9, 0, 0, 0);
        return d;
    }, []);

    const defaultEnd = useMemo(() => {
        const end = new Date(defaultStart);
        end.setDate(end.getDate() + initialDays);
        return end;
    }, [defaultStart, initialDays]);

    const { data, setData, post, processing, errors } = useForm({
        customer_id: customerContext.customer_id ? String(customerContext.customer_id) : '',
        vehicle_id: String(vehicle.id),
        branch_id: String(vehicle.branch_id),
        return_branch_id: String(vehicle.branch_id),
        start_at: toDatetimeLocal(defaultStart),
        end_at: toDatetimeLocal(defaultEnd),
        promo_code: '',
        redirect_to_invoice: true,
    });

    const [promoInput, setPromoInput] = useState('');
    const [promoApplied, setPromoApplied] = useState<{ code: string; name: string; discount: number } | null>(null);
    const [promoMessage, setPromoMessage] = useState<string | null>(null);
    const [promoError, setPromoError] = useState<string | null>(null);
    const [checkingPromo, setCheckingPromo] = useState(false);

    const formErrors = errors as Record<string, string | undefined>;
    const generalError =
        formErrors.booking ??
        formErrors.reservation ??
        formErrors.customer_id ??
        formErrors.vehicle_id ??
        formErrors.branch_id ??
        formErrors.return_branch_id;

    const minStartDateTime = useMemo(() => {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        return now.toISOString().slice(0, 16);
    }, []);

    const dateRangeError = useMemo(() => {
        const s = new Date(data.start_at).getTime();
        const e = new Date(data.end_at).getTime();
        if (Number.isNaN(s) || Number.isNaN(e)) return 'Format tanggal tidak valid.';
        if (e <= s) return 'Tanggal & jam pengembalian harus lebih akhir dari pengambilan.';
        return null;
    }, [data.start_at, data.end_at]);

    const durationDays = useMemo(() => {
        const s = new Date(data.start_at).getTime();
        const e = new Date(data.end_at).getTime();
        if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 1;
        return Math.max(1, Math.ceil((e - s) / (1000 * 60 * 60 * 24)));
    }, [data.start_at, data.end_at]);

    const applyPresetDays = (d: number) => {
        const base = new Date(data.start_at);
        const start = Number.isNaN(base.getTime()) ? new Date(defaultStart) : base;
        const nextEnd = new Date(start);
        nextEnd.setDate(nextEnd.getDate() + d);
        setData({
            ...data,
            start_at: toDatetimeLocal(start),
            end_at: toDatetimeLocal(nextEnd),
        });
    };

    const discountPct = customerContext.membership_discount || 0;
    const subtotal = vehicle.daily_rate * durationDays;
    const discountAmount = Math.round(subtotal * (discountPct / 100));
    const promoDiscount = promoApplied ? promoApplied.discount : 0;
    const estimatedTotal = Math.max(0, subtotal - discountAmount - promoDiscount);

    const handleCheckPromo = async () => {
        const code = promoInput.trim().toUpperCase();
        if (!code) return;
        setCheckingPromo(true);
        setPromoError(null);
        setPromoMessage(null);
        try {
            const xsrf = document.cookie
                .split('; ')
                .find((row) => row.startsWith('XSRF-TOKEN='))
                ?.split('=')[1];
            const res = await fetch('/catalog/promo/validate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    ...(xsrf ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrf) } : {}),
                },
                body: JSON.stringify({
                    code,
                    days: durationDays,
                    base_total: Math.max(0, subtotal - discountAmount),
                }),
            });
            const json = await res.json();
            if (!res.ok || !json.valid) {
                setPromoApplied(null);
                setData('promo_code', '');
                setPromoError(json.message ?? 'Kode promo tidak valid.');
            } else {
                setPromoApplied({ code: json.code, name: json.name, discount: Number(json.discount_amount ?? 0) });
                setData('promo_code', json.code);
                setPromoMessage(json.message);
            }
        } catch {
            setPromoError('Gagal memeriksa kode promo. Silakan coba lagi.');
        } finally {
            setCheckingPromo(false);
        }
    };
    const isAvailable = vehicle.status === 'available';
    const isVerified = customerContext.verification_status === 'verified';

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Beranda', href: '/dashboard' },
        { title: 'Katalog Armada', href: '/catalog' },
        { title: `${vehicle.brand} ${vehicle.model}`, href: `/catalog/${vehicle.id}` },
    ];

    const handleDirectBooking = (e: React.FormEvent) => {
        e.preventDefault();
        if (dateRangeError) return;
        post('/reservations');
    };

    const isCrossBranch = String(data.return_branch_id) !== String(vehicle.branch_id);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${vehicle.brand} ${vehicle.model} — MOVARA`} />

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 pb-28 sm:px-6 md:py-8 lg:px-8 lg:pb-12">
                <FlashBanner />
                {/* TOP BACK + 3-STEP BOOKING STEPPER */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Button asChild variant="ghost" size="sm" className="w-fit -ml-2">
                        <Link href="/catalog">
                            <ArrowLeft className="size-4" />
                            Kembali ke Katalog Armada
                        </Link>
                    </Button>

                    <ol className="flex items-center gap-2 text-xs">
                        <li className="bg-primary text-primary-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium">
                            <span>1. Pilih &amp; Pesan</span>
                        </li>
                        <span className="text-muted-foreground">→</span>
                        <li className="bg-muted text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                            <span>2. Bayar Tagihan</span>
                        </li>
                        <span className="text-muted-foreground">→</span>
                        <li className="bg-muted text-muted-foreground inline-flex items-center gap-1.5 rounded-full px-3 py-1">
                            <span>3. Ambil Mobil</span>
                        </li>
                    </ol>
                </div>

                {/* MAIN 2-COLUMN VEHICLE DETAIL + STICKY BOOKING PANEL */}
                <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
                    {/* LEFT COLUMN: GALLERY + SPECS + INCLUSIONS */}
                    <div className="space-y-6 lg:col-span-7">
                        <motion.div
                            initial={{ opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.45, ease: MOVARA_EASE }}
                            className="relative overflow-hidden rounded-3xl border shadow-sm"
                        >
                            <VehicleVisual
                                categoryCode={vehicle.category_code}
                                alt={`${vehicle.brand} ${vehicle.model}`}
                                className="h-72 w-full sm:h-96"
                            />
                            <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                                <span className="bg-background/90 border-border rounded-full border px-3 py-1 text-xs font-medium backdrop-blur-md">
                                    {vehicle.category_name}
                                </span>
                                <span className="bg-background/90 border-border rounded-full border px-3 py-1 text-xs font-medium tabular-nums backdrop-blur-md">
                                    Tahun {vehicle.year}
                                </span>
                            </div>
                            <div className="absolute top-4 right-4">
                                <StatusBadge status={vehicle.status} />
                            </div>
                        </motion.div>

                        <FadeInUp className="space-y-2">
                            <div className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                                <span className="inline-flex items-center gap-1">
                                    <MapPin className="size-3.5" />
                                    {vehicle.branch_name}
                                    {vehicle.branch_address ? ` (${vehicle.branch_address})` : ''}
                                </span>
                            </div>
                            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                                {vehicle.brand} {vehicle.model}
                            </h1>
                            <p className="text-muted-foreground text-sm leading-relaxed">
                                {vehicle.category_description ||
                                    'Kendaraan bersih, rutin diservis berkala, dan siap menemani perjalanan dalam kota maupun luar kota Anda dengan nyaman.'}
                            </p>
                        </FadeInUp>

                        {/* SPECS GRID */}
                        <FadeInUp>
                            <Card className="rounded-2xl">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-base">Spesifikasi Kendaraan</CardTitle>
                                    <CardDescription className="text-xs">
                                        Detail teknis dan kondisi unit yang siap digunakan.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    {[
                                        { icon: SlidersHorizontal, label: 'Transmisi', value: formatTransmission(vehicle.transmission) },
                                        { icon: Users, label: 'Kapasitas', value: `${vehicle.seat_capacity} Penumpang` },
                                        { icon: Calendar, label: 'Tahun', value: String(vehicle.year) },
                                        { icon: Gauge, label: 'Odometer', value: `${vehicle.odometer_km.toLocaleString('id-ID')} km` },
                                        { icon: Palette, label: 'Warna', value: vehicle.color || '-' },
                                        { icon: ShieldCheck, label: 'Kondisi', value: formatCondition(vehicle.condition) },
                                    ].map((spec) => (
                                        <div key={spec.label} className="bg-muted/35 rounded-xl border p-3.5">
                                            <div className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                                                <spec.icon className="size-3.5" />
                                                {spec.label}
                                            </div>
                                            <div className="mt-1 text-sm font-semibold capitalize tabular-nums">{spec.value}</div>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        </FadeInUp>

                        {/* WHAT'S INCLUDED */}
                        <FadeInUp>
                            <Card className="metric-card-surface rounded-2xl">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-base">Sudah Termasuk dalam Sewa</CardTitle>
                                </CardHeader>
                                <CardContent className="grid gap-3 sm:grid-cols-2">
                                    {[
                                        {
                                            icon: Wrench,
                                            title: 'Servis & Pengecekan Berkala',
                                            desc: 'Setiap unit dicek mesin, rem, ban, dan AC sebelum serah terima.',
                                        },
                                        {
                                            icon: MapPin,
                                            title: 'Pantauan GPS & Bantuan 24 Jam',
                                            desc: 'Keamanan berkendara terpantau aktif dengan tim bantuan siap dihubungi.',
                                        },
                                        {
                                            icon: Sparkles,
                                            title: 'Kabin Bersih & Wangi',
                                            desc: 'Pembersihan interior dan eksterior menyeluruh sebelum unit diserahkan.',
                                        },
                                        {
                                            icon: CheckCircle2,
                                            title: 'Harga Jujur Tanpa Biaya Tersembunyi',
                                            desc: 'Rincian tarif dan potongan member terlihat jelas sejak awal.',
                                        },
                                    ].map((inc) => (
                                        <div key={inc.title} className="bg-background/80 flex items-start gap-3 rounded-xl border p-3.5">
                                            <div className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-lg border">
                                                <inc.icon className="size-4" />
                                            </div>
                                            <div>
                                                <div className="text-xs font-semibold">{inc.title}</div>
                                                <div className="text-muted-foreground mt-0.5 text-[11px] leading-relaxed">{inc.desc}</div>
                                            </div>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        </FadeInUp>

                        {/* AVAILABILITY CALENDAR */}
                        <FadeInUp>
                            <Card className="rounded-2xl">
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Calendar className="size-4" />
                                        Kalender Ketersediaan Unit
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Tanggal berwarna merah muda sudah terpesan; pilih rentang tanggal kosong pada panel pemesanan.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <AvailabilityCalendar
                                        bookedRanges={bookedRanges}
                                        selectedStartDate={data.start_at}
                                        selectedEndDate={data.end_at}
                                    />
                                </CardContent>
                            </Card>
                        </FadeInUp>

                        {/* VERIFIED REVIEWS */}
                        <FadeInUp>
                            <Card className="rounded-2xl">
                                <CardHeader className="pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <CardTitle className="flex items-center gap-2 text-base">
                                                <Star className="size-4 fill-amber-400 text-amber-400" />
                                                Ulasan Penyewa Terverifikasi
                                            </CardTitle>
                                            <CardDescription className="text-xs">
                                                Penilaian asli dari pelanggan yang telah menyelesaikan perjalanan dengan unit ini.
                                            </CardDescription>
                                        </div>
                                        {vehicle.avg_rating && (
                                            <div className="bg-amber-500/10 border-amber-500/25 flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                                                <Star className="size-3.5 fill-amber-400 text-amber-400" />
                                                {vehicle.avg_rating.toFixed(1)} ({vehicle.review_count ?? reviews.length} ulasan)
                                            </div>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {reviews.length === 0 ? (
                                        <p className="text-muted-foreground rounded-xl border border-dashed p-4 text-center text-xs">
                                            Belum ada ulasan untuk unit ini. Jadilah penyewa pertama yang memberikan ulasan setelah perjalanan selesai.
                                        </p>
                                    ) : (
                                        reviews.map((rev) => (
                                            <div key={rev.id} className="bg-muted/30 space-y-1.5 rounded-xl border p-3.5 text-xs">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-semibold">{rev.customer_name}</span>
                                                    <span className="flex items-center gap-0.5 text-amber-500">
                                                        {Array.from({ length: 5 }).map((_, i) => (
                                                            <Star
                                                                key={i}
                                                                className={`size-3 ${i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'}`}
                                                            />
                                                        ))}
                                                    </span>
                                                </div>
                                                {rev.review_text && <p className="text-muted-foreground leading-relaxed">{rev.review_text}</p>}
                                                {rev.created_at && <div className="text-muted-foreground/70 text-[11px]">{rev.created_at}</div>}
                                            </div>
                                        ))
                                    )}
                                </CardContent>
                            </Card>
                        </FadeInUp>

                        {/* RENTAL TERMS SUMMARY */}
                        <FadeInUp>
                            <Card className="rounded-2xl">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-base">Ketentuan Penting Sewa</CardTitle>
                                    <CardDescription className="text-xs">
                                        Hal-hal utama yang perlu diketahui sebelum serah terima kendaraan.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-2.5 text-xs">
                                    <div className="bg-muted/35 rounded-xl border p-3">
                                        <span className="font-semibold">Syarat Dokumen:</span> Wajib memiliki KTP &amp; SIM A aktif yang telah terverifikasi pada halaman Profil sebelum pengambilan unit.
                                    </div>
                                    <div className="bg-muted/35 rounded-xl border p-3">
                                        <span className="font-semibold">Serah Terima &amp; Keterlambatan:</span> Pengambilan dan pengembalian dilakukan pada jam operasional cabang (07:00 – 21:00 WITA). Keterlambatan di luar jadwal dapat dikenakan biaya tambahan sesuai ketentuan.
                                    </div>
                                    <div className="bg-muted/35 rounded-xl border p-3">
                                        <span className="font-semibold">Perubahan Jadwal &amp; Pembatalan:</span> Anda dapat mengajukan perubahan jadwal atau pembatalan langsung dari halaman Perjalanan Saya selama belum memasuki masa sewa.
                                    </div>
                                </CardContent>
                            </Card>
                        </FadeInUp>
                    </div>

                    {/* RIGHT COLUMN: STICKY BOOKING PANEL */}
                    <div id="panel-pesan" className="scroll-mt-24 lg:sticky lg:top-24 lg:col-span-5">
                        <motion.div
                            initial={{ opacity: 0, y: 16 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.45, delay: 0.1, ease: MOVARA_EASE }}
                        >
                            <Card className="metric-card-surface rounded-3xl border shadow-lg">
                                <CardHeader className="border-b pb-4">
                                    <div className="flex items-end justify-between gap-2">
                                        <div>
                                            <div className="text-muted-foreground text-xs">Tarif Harian</div>
                                            <div className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
                                                Rp {vehicle.daily_rate.toLocaleString('id-ID')}
                                                <span className="text-muted-foreground text-xs font-normal"> /hari</span>
                                            </div>
                                        </div>
                                        {discountPct > 0 && (
                                            <span className="border-emerald-500/30 bg-emerald-500/10 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                                <Award className="size-3.5" />
                                                Diskon {discountPct}%
                                            </span>
                                        )}
                                    </div>
                                </CardHeader>

                                <CardContent className="pt-5">
                                    <form onSubmit={handleDirectBooking} className="space-y-4">
                                        {generalError && (
                                            <Alert variant="destructive">
                                                <AlertTriangle className="size-4" />
                                                <AlertDescription className="text-xs">{generalError}</AlertDescription>
                                            </Alert>
                                        )}

                                        {!data.customer_id && (
                                            <Alert>
                                                <AlertTriangle className="size-4" />
                                                <AlertDescription className="text-xs">
                                                    Profil pelanggan belum ditemukan pada akun ini. Lengkapi profil Anda di halaman{' '}
                                                    <Link href="/customer/profile" className="font-semibold underline">
                                                        Profil Pelanggan
                                                    </Link>{' '}
                                                    atau gunakan formulir{' '}
                                                    <Link
                                                        href={`/reservations/create?vehicle_id=${vehicle.id}&branch_id=${vehicle.branch_id}`}
                                                        className="font-semibold underline"
                                                    >
                                                        Buat Reservasi
                                                    </Link>
                                                    .
                                                </AlertDescription>
                                            </Alert>
                                        )}

                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-muted-foreground font-medium">Pilih Cepat Durasi</span>
                                                <span className="font-semibold tabular-nums">{durationDays} Hari</span>
                                            </div>
                                            <div className="grid grid-cols-4 gap-1.5">
                                                {[1, 3, 5, 7].map((d) => (
                                                    <button
                                                        key={d}
                                                        type="button"
                                                        onClick={() => applyPresetDays(d)}
                                                        className={`rounded-xl border py-1.5 text-xs font-medium transition-colors ${
                                                            durationDays === d
                                                                ? 'border-primary bg-primary text-primary-foreground'
                                                                : 'border-border text-muted-foreground hover:bg-muted'
                                                        }`}
                                                    >
                                                        {d} Hari
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="start_at" className="text-xs">
                                                    Tanggal &amp; Jam Ambil
                                                </Label>
                                                <Input
                                                    id="start_at"
                                                    type="datetime-local"
                                                    min={minStartDateTime}
                                                    value={data.start_at}
                                                    onChange={(e) => setData('start_at', e.target.value)}
                                                    required
                                                    className="h-10 text-xs"
                                                />
                                                <InputError message={errors.start_at} />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="end_at" className="text-xs">
                                                    Tanggal &amp; Jam Kembali
                                                </Label>
                                                <Input
                                                    id="end_at"
                                                    type="datetime-local"
                                                    min={data.start_at || minStartDateTime}
                                                    value={data.end_at}
                                                    onChange={(e) => setData('end_at', e.target.value)}
                                                    required
                                                    className="h-10 text-xs"
                                                />
                                                <InputError message={errors.end_at} />
                                            </div>
                                        </div>

                                        {dateRangeError && (
                                            <Alert variant="destructive">
                                                <AlertTriangle className="size-4" />
                                                <AlertDescription className="text-xs">{dateRangeError}</AlertDescription>
                                            </Alert>
                                        )}

                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <div className="space-y-1.5">
                                                <Label className="text-xs">Cabang Pengambilan</Label>
                                                <div className="bg-muted/50 text-foreground flex h-9 items-center rounded-lg border px-3 text-xs font-medium">
                                                    {vehicle.branch_name}
                                                </div>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="return_branch" className="text-xs">
                                                    Cabang Pengembalian
                                                </Label>
                                                <select
                                                    id="return_branch"
                                                    value={data.return_branch_id}
                                                    onChange={(e) => setData('return_branch_id', e.target.value)}
                                                    className="border-input bg-background h-10 w-full rounded-lg border px-3 text-xs font-medium"
                                                >
                                                    {branches.map((b) => (
                                                        <option key={b.id} value={String(b.id)}>
                                                            {b.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        {isCrossBranch && (
                                            <div className="bg-muted/40 text-muted-foreground rounded-xl border px-3 py-2 text-[11px]">
                                                Pengembalian lintas cabang dipilih. Penyesuaian biaya antar-cabang (bila berlaku) akan ditampilkan jelas pada halaman tagihan sebelum Anda membayar.
                                            </div>
                                        )}

                                        {/* PROMO CODE INPUT */}
                                        <div className="space-y-1.5">
                                            <Label htmlFor="promo_code" className="text-xs font-medium">
                                                Kode Promo / Voucher (Opsional)
                                            </Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    id="promo_code"
                                                    value={promoInput}
                                                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                                                    placeholder="Contoh: MOVARA10 atau HEMAT50K"
                                                    className="h-11 rounded-xl font-mono text-base uppercase sm:h-9 sm:text-xs"
                                                />
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-11 shrink-0 rounded-xl px-4 sm:h-9"
                                                    disabled={checkingPromo || !promoInput.trim()}
                                                    onClick={handleCheckPromo}
                                                >
                                                    {checkingPromo ? 'Cek...' : 'Pakai'}
                                                </Button>
                                            </div>
                                            {promoMessage && <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{promoMessage}</p>}
                                            {promoError && <p className="text-destructive text-[11px]">{promoError}</p>}
                                        </div>

                                        {/* PRICE BREAKDOWN */}
                                        <div className="bg-muted/45 space-y-2 rounded-2xl border p-4 text-xs">
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">
                                                    Sewa {durationDays} hari × Rp {vehicle.daily_rate.toLocaleString('id-ID')}
                                                </span>
                                                <span className="font-medium tabular-nums">Rp {subtotal.toLocaleString('id-ID')}</span>
                                            </div>
                                            {discountAmount > 0 && (
                                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                                    <span>
                                                        Diskon Member {customerContext.membership_name} ({discountPct}%)
                                                    </span>
                                                    <span className="font-medium tabular-nums">
                                                        - Rp {discountAmount.toLocaleString('id-ID')}
                                                    </span>
                                                </div>
                                            )}
                                            {promoApplied && promoDiscount > 0 && (
                                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                                    <span>Voucher Promo ({promoApplied.code})</span>
                                                    <span className="font-medium tabular-nums">
                                                        - Rp {promoDiscount.toLocaleString('id-ID')}
                                                    </span>
                                                </div>
                                            )}
                                            <div className="border-border flex items-baseline justify-between border-t pt-2.5">
                                                <span className="font-semibold">Perkiraan Total</span>
                                                <span className="text-xl font-semibold tracking-tight tabular-nums">
                                                    Rp {estimatedTotal.toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                            <div className="text-muted-foreground text-[11px]">
                                                Total final (termasuk penyesuaian musim/akhir pekan bila ada) langsung tampil di halaman tagihan sebelum pembayaran.
                                            </div>
                                        </div>

                                        {/* VERIFICATION STATUS CHECK */}
                                        {isVerified ? (
                                            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
                                                <CheckCircle2 className="size-4 shrink-0" />
                                                <span>Identitas KTP &amp; SIM Anda sudah terverifikasi. Siap pesan!</span>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                                                <span>Lengkapi verifikasi KTP &amp; SIM agar pesanan langsung disetujui.</span>
                                                <Link
                                                    href={`/customer/profile?tab=documents&return_to=${encodeURIComponent(`/catalog/${vehicle.id}`)}`}
                                                    className="shrink-0 font-semibold underline"
                                                >
                                                    Verifikasi
                                                </Link>
                                            </div>
                                        )}

                                        {isAvailable ? (
                                            <Button
                                                type="submit"
                                                size="lg"
                                                disabled={processing || !data.customer_id || dateRangeError !== null}
                                                className="h-11 w-full rounded-xl"
                                            >
                                                {processing ? 'Membuat Pesanan...' : 'Pesan Mobil Sekarang'}
                                                <ArrowRight className="size-4" />
                                            </Button>
                                        ) : (
                                            <Button type="button" size="lg" variant="secondary" disabled className="h-11 w-full rounded-xl">
                                                Unit Sedang Tidak Tersedia
                                            </Button>
                                        )}

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            className="h-10 w-full rounded-xl"
                                            asChild
                                        >
                                            <a
                                                href={buildWhatsAppUrl(
                                                    `Halo MOVARA ${vehicle.branch_name}, saya ingin bertanya tentang unit ${vehicle.brand} ${vehicle.model} (${vehicle.year}) untuk sewa ${durationDays} hari.`,
                                                )}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                <MessageCircle className="size-4 text-emerald-600" />
                                                Tanya Cabang via WhatsApp
                                            </a>
                                        </Button>
                                    </form>
                                </CardContent>
                            </Card>
                        </motion.div>
                    </div>
                </div>

                {/* RELATED VEHICLES */}
                {relatedVehicles.length > 0 && (
                    <section className="space-y-4 border-t pt-8">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-semibold tracking-tight">Pilihan Armada Serupa</h2>
                                <p className="text-muted-foreground text-xs">Alternatif unit lain yang bisa Anda pertimbangkan.</p>
                            </div>
                            <Button asChild variant="outline" size="sm" className="rounded-full">
                                <Link href="/catalog">Lihat Semua</Link>
                            </Button>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {relatedVehicles.map((rv) => (
                                <Link key={rv.id} href={`/catalog/${rv.id}`} className="block">
                                    <Card className="interactive-card group h-full overflow-hidden rounded-2xl border">
                                        <div className="relative">
                                            <VehicleVisual
                                                categoryCode={rv.category_code}
                                                alt={`${rv.brand} ${rv.model}`}
                                                className="h-44 w-full border-b"
                                            />
                                            <span className="bg-background/90 border-border absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-md">
                                                {rv.category_name}
                                            </span>
                                        </div>
                                        <CardContent className="flex items-center justify-between gap-3 p-4">
                                            <div>
                                                <div className="text-muted-foreground text-xs">
                                                    {rv.brand} • {rv.year}
                                                </div>
                                                <div className="font-semibold">{rv.model}</div>
                                                <div className="text-muted-foreground mt-0.5 text-xs">{rv.branch_name}</div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-sm font-semibold tabular-nums">
                                                    Rp {rv.daily_rate.toLocaleString('id-ID')}
                                                </div>
                                                <div className="text-muted-foreground text-[11px]">/hari</div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
            </div>

            {/* MOBILE STICKY BOTTOM BOOKING BAR */}
            <div className="border-border bg-card/95 fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg backdrop-blur-xl lg:hidden">
                <div>
                    <div className="text-muted-foreground text-[11px]">Perkiraan {durationDays} hari</div>
                    <div className="text-lg font-semibold tracking-tight tabular-nums">
                        Rp {estimatedTotal.toLocaleString('id-ID')}
                    </div>
                </div>
                {isAvailable ? (
                    <Button asChild size="lg" className="rounded-xl px-5">
                        <a href="#panel-pesan">
                            Pesan Sekarang
                            <ArrowRight className="size-4" />
                        </a>
                    </Button>
                ) : (
                    <Button size="lg" variant="secondary" disabled className="rounded-xl">
                        Tidak Tersedia
                    </Button>
                )}
            </div>
        </AppLayout>
    );
}
