import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { FlashBanner } from '@/components/flash-banner';
import { MOVARA_EASE } from '@/components/motion-primitives';
import { EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    ArrowRight,
    CalendarCheck,
    CalendarClock,
    CalendarPlus,
    CalendarRange,
    Car,
    Clock,
    CreditCard,
    KeyRound,
    MapPin,
    Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';

interface ReservationChangeItem {
    id: number;
    new_start_at: string;
    new_end_at: string;
    status: string;
    reason: string | null;
}

interface ReservationItem {
    id: number;
    booking_code: string;
    customer_id: number;
    vehicle_id: number;
    vehicle_label?: string;
    vehicle_year?: number | null;
    vehicle_plate?: string | null;
    vehicle_category_code?: string;
    vehicle_category_name?: string;
    branch_name: string;
    return_branch_name: string | null;
    start_at: string;
    end_at: string;
    status: string;
    quoted_total: string | null;
    currency: string;
    hold_expires_at: string | null;
    can_cancel: boolean;
    can_approve: boolean;
    invoice_id: number | null;
    invoice_status: string | null;
    can_view_invoice: boolean;
    can_create_invoice: boolean;
    rental_id?: number | null;
    rental_code?: string | null;
    can_pickup?: boolean;
    changes: ReservationChangeItem[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Beranda', href: '/dashboard' },
    { title: 'Perjalanan Saya', href: '/reservations' },
];

const STAFF_ROLES = new Set(['Admin Rental', 'Manager Cabang', 'Finance Staff', 'Teknisi', 'Owner', 'System Administrator']);

function tripStepIndex(status: string, invoiceStatus: string | null): number {
    if (status === 'cancelled' || status === 'expired') return 0;
    if (status === 'confirmed') return 3;
    if (invoiceStatus === 'PAID') return 3;
    if (status === 'pending_payment' || status === 'on_hold' || status === 'booked') return 2;
    return 1;
}

function formatRupiah(amount: string | number | null): string {
    if (amount === null || amount === undefined || amount === '') return '-';
    return `Rp ${Number(amount).toLocaleString('id-ID')}`;
}

export default function ReservationsIndex({
    reservations,
    canCreate,
}: {
    reservations: ReservationItem[];
    canCreate: boolean;
}) {
    const { auth } = usePage<SharedData>().props;
    const roles = auth?.roles ?? [];
    const isCustomerOnly = roles.includes('Customer') && !roles.some((r) => STAFF_ROLES.has(r));
    const [tripTab, setTripTab] = useState<'all' | 'unpaid' | 'active' | 'closed'>('all');
    const [search, setSearch] = useState('');
    const [rescheduleTarget, setRescheduleTarget] = useState<ReservationItem | null>(null);
    const rescheduleForm = useForm({
        new_start_at: '',
        new_end_at: '',
        reason: '',
    });

    const visibleReservations = useMemo(() => {
        const q = search.trim().toLowerCase();
        return reservations
            .filter((r) => {
                if (!isCustomerOnly || tripTab === 'all') return true;
                if (tripTab === 'unpaid') return r.status === 'pending_payment' || r.invoice_status === 'UNPAID';
                if (tripTab === 'active') return !['cancelled', 'expired'].includes(r.status);
                return ['cancelled', 'expired'].includes(r.status);
            })
            .filter(
                (r) =>
                    !q ||
                    r.booking_code.toLowerCase().includes(q) ||
                    (r.vehicle_label ?? '').toLowerCase().includes(q) ||
                    r.branch_name.toLowerCase().includes(q),
            );
    }, [reservations, isCustomerOnly, tripTab, search]);

    const handleCancel = (r: ReservationItem) => {
        router.post(`/reservations/${r.id}/cancel`, { reason: 'Dibatalkan pengguna' });
    };

    const submitReschedule = (e: React.FormEvent) => {
        e.preventDefault();
        if (!rescheduleTarget) return;
        rescheduleForm.post(`/reservations/${rescheduleTarget.id}/reschedule`, {
            onSuccess: () => {
                setRescheduleTarget(null);
                rescheduleForm.reset();
            },
        });
    };

    const handleDecideChange = (changeId: number, approve: boolean) => {
        router.post(`/reservations/changes/${changeId}/decide`, { approve });
    };

    const confirmedCount = reservations.filter((r) => r.status === 'confirmed').length;
    const pendingCount = reservations.filter((r) => r.status === 'pending_payment' || r.status === 'on_hold').length;
    const activeCount = reservations.filter((r) => !['cancelled', 'expired'].includes(r.status)).length;
    const closedCount = reservations.filter((r) => ['cancelled', 'expired'].includes(r.status)).length;

    const rescheduleDialog = (
        <Dialog open={rescheduleTarget !== null} onOpenChange={(o) => !o && setRescheduleTarget(null)}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Ajukan Perubahan Jadwal</DialogTitle>
                    <DialogDescription>
                        Pesanan {rescheduleTarget?.booking_code}. Ketersediaan mobil akan dicek kembali untuk tanggal baru Anda.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submitReschedule} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="new_start_at" className="text-xs">
                                Waktu Mulai Baru
                            </Label>
                            <Input
                                id="new_start_at"
                                type="datetime-local"
                                className="h-10 text-xs"
                                value={rescheduleForm.data.new_start_at}
                                onChange={(e) => rescheduleForm.setData('new_start_at', e.target.value)}
                                required
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="new_end_at" className="text-xs">
                                Waktu Selesai Baru
                            </Label>
                            <Input
                                id="new_end_at"
                                type="datetime-local"
                                className="h-10 text-xs"
                                value={rescheduleForm.data.new_end_at}
                                onChange={(e) => rescheduleForm.setData('new_end_at', e.target.value)}
                                required
                            />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="reason" className="text-xs">
                            Alasan Perubahan (Opsional)
                        </Label>
                        <Input
                            id="reason"
                            className="h-10"
                            value={rescheduleForm.data.reason}
                            onChange={(e) => rescheduleForm.setData('reason', e.target.value)}
                            placeholder="Contoh: Perubahan jadwal penerbangan"
                        />
                    </div>
                    <DialogFooter className="gap-2 pt-2">
                        <Button type="button" variant="outline" className="rounded-xl" onClick={() => setRescheduleTarget(null)}>
                            Batal
                        </Button>
                        <Button type="submit" className="rounded-xl" disabled={rescheduleForm.processing}>
                            {rescheduleForm.processing ? 'Mengirim...' : 'Kirim Permintaan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );

    if (isCustomerOnly) {
        return (
            <AppLayout breadcrumbs={breadcrumbs}>
                <Head title="Perjalanan Saya — MOVARA" />

                <div className="flex flex-col">
                    {/* FULL-BLEED EDITORIAL HEADER */}
                    <section className="relative overflow-hidden bg-neutral-950 text-neutral-50">
                        <img
                            src="/images/movara/hero-showroom.jpg"
                            alt="Perjalanan Saya MOVARA"
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neutral-950/92 via-neutral-950/75 to-neutral-950/70" />

                        <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-12">
                            <div className="space-y-2">
                                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-0.5 text-xs font-medium text-white backdrop-blur-md">
                                    <CalendarRange className="size-3.5 text-amber-400" />
                                    <span>{activeCount} Perjalanan Aktif • {pendingCount} Menunggu Pembayaran</span>
                                </div>
                                <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Perjalanan Saya</h1>
                                <p className="max-w-xl text-sm text-neutral-300">
                                    Pantau status pesanan mobil, selesaikan pembayaran, atau atur ulang jadwal perjalanan Anda di satu tempat.
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                                <Button
                                    asChild
                                    variant="outline"
                                    size="sm"
                                    className="rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                                >
                                    <Link href="/billing/invoices">
                                        <CreditCard className="size-4" />
                                        Semua Tagihan
                                    </Link>
                                </Button>
                                {canCreate && (
                                    <Button asChild size="sm" className="rounded-full bg-white text-neutral-950 hover:bg-neutral-200">
                                        <Link href="/catalog">
                                            <Car className="size-4" />
                                            Pesan Mobil Baru
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        </div>
                    </section>

                    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
                        <FlashBanner />

                        {/* FILTER TABS + SEARCH BAR */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="border-border bg-muted/40 inline-flex flex-wrap rounded-full border p-1 text-xs">
                                {[
                                    { id: 'all', label: `Semua (${reservations.length})` },
                                    { id: 'unpaid', label: `Perlu Dibayar (${pendingCount})` },
                                    { id: 'active', label: `Aktif (${activeCount})` },
                                    { id: 'closed', label: `Dibatalkan (${closedCount})` },
                                ].map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setTripTab(opt.id as 'all' | 'unpaid' | 'active' | 'closed')}
                                        className={`rounded-full px-3.5 py-1.5 font-medium transition-all ${
                                            tripTab === opt.id
                                                ? 'bg-background text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>

                            <div className="relative w-full sm:w-64">
                                <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari kode pesanan atau mobil..."
                                    className="h-9 rounded-full pl-9 text-xs"
                                />
                            </div>
                        </div>

                        {/* TRIP CARDS */}
                        {visibleReservations.length === 0 ? (
                            <Card className="rounded-2xl">
                                <EmptyState
                                    icon={CalendarRange}
                                    title="Belum ada perjalanan pada kategori ini"
                                    description="Jelajahi katalog armada kami dan pesan mobil pertama Anda dengan mudah."
                                    action={
                                        canCreate ? (
                                            <Button asChild size="sm" className="rounded-full">
                                                <Link href="/catalog">
                                                    <Car className="size-4" />
                                                    Jelajahi Katalog Armada
                                                </Link>
                                            </Button>
                                        ) : undefined
                                    }
                                />
                            </Card>
                        ) : (
                            <div className="grid gap-5">
                                {visibleReservations.map((r, idx) => {
                                    const step = tripStepIndex(r.status, r.invoice_status);
                                    const needsPayment =
                                        (r.can_view_invoice && r.invoice_status === 'UNPAID') || r.can_create_invoice;

                                    return (
                                        <motion.div
                                            key={r.id}
                                            initial={{ opacity: 0, y: 12 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.35, delay: Math.min(idx * 0.04, 0.2), ease: MOVARA_EASE }}
                                        >
                                            <Card className="interactive-card overflow-hidden rounded-3xl border">
                                                <div className="flex flex-col md:flex-row">
                                                    {/* LEFT STUDIO CAR IMAGE */}
                                                    <Link
                                                        href={`/catalog/${r.vehicle_id}`}
                                                        className="relative block shrink-0 md:w-64 lg:w-72"
                                                    >
                                                        <VehicleVisual
                                                            categoryCode={r.vehicle_category_code ?? 'MPV'}
                                                            alt={r.vehicle_label ?? `Unit #${r.vehicle_id}`}
                                                            className="h-48 w-full md:h-full md:min-h-[240px]"
                                                        />
                                                        <span className="bg-background/90 border-border absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-md">
                                                            {r.vehicle_category_name ?? 'Armada'}
                                                        </span>
                                                        <span className="bg-neutral-950/75 absolute bottom-3 left-3 rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold text-white backdrop-blur-md">
                                                            {r.booking_code}
                                                        </span>
                                                    </Link>

                                                    {/* RIGHT TRIP DETAILS */}
                                                    <div className="flex flex-1 flex-col justify-between gap-4 p-5 sm:p-6">
                                                        {/* TOP HEADER ROW */}
                                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                                            <div className="space-y-1">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
                                                                        {r.vehicle_label ?? `Unit #${r.vehicle_id}`}
                                                                        {r.vehicle_year ? ` (${r.vehicle_year})` : ''}
                                                                    </h2>
                                                                    <StatusBadge status={r.status} />
                                                                </div>
                                                                {r.vehicle_plate && (
                                                                    <div className="text-muted-foreground text-xs">
                                                                        Plat {r.vehicle_plate}
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {r.quoted_total && (
                                                                <div className="text-left sm:text-right">
                                                                    <div className="text-muted-foreground text-[11px]">Total Biaya Sewa</div>
                                                                    <div className="text-xl font-semibold tracking-tight tabular-nums">
                                                                        {formatRupiah(r.quoted_total)}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* 3-STEP PROGRESS BAR */}
                                                        {step > 0 && (
                                                            <div className="grid grid-cols-3 gap-2 text-[11px]">
                                                                {[
                                                                    { n: 1, label: '1. Pesanan Dibuat' },
                                                                    { n: 2, label: '2. Pembayaran' },
                                                                    { n: 3, label: '3. Siap Diambil' },
                                                                ].map((st) => (
                                                                    <div key={st.n} className="space-y-1">
                                                                        <div
                                                                            className={`h-1.5 w-full rounded-full transition-colors ${
                                                                                step >= st.n ? 'bg-primary' : 'bg-muted'
                                                                            }`}
                                                                        />
                                                                        <span
                                                                            className={
                                                                                step >= st.n
                                                                                    ? 'text-foreground font-medium'
                                                                                    : 'text-muted-foreground'
                                                                            }
                                                                        >
                                                                            {st.label}
                                                                        </span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}

                                                        {/* ITINERARY BOXES */}
                                                        <div className="grid gap-3 sm:grid-cols-2">
                                                            <div className="bg-muted/35 rounded-2xl border p-3.5">
                                                                <div className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-medium uppercase">
                                                                    <MapPin className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                                    Pengambilan
                                                                </div>
                                                                <div className="mt-1 text-sm font-semibold">{r.branch_name}</div>
                                                                <div className="text-muted-foreground mt-0.5 text-xs tabular-nums">
                                                                    {r.start_at}
                                                                </div>
                                                            </div>
                                                            <div className="bg-muted/35 rounded-2xl border p-3.5">
                                                                <div className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-medium uppercase">
                                                                    <MapPin className="size-3.5 text-amber-600 dark:text-amber-400" />
                                                                    Pengembalian
                                                                </div>
                                                                <div className="mt-1 text-sm font-semibold">
                                                                    {r.return_branch_name ?? r.branch_name}
                                                                </div>
                                                                <div className="text-muted-foreground mt-0.5 text-xs tabular-nums">
                                                                    {r.end_at}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* HOLD EXPIRY ALERT */}
                                                        {r.hold_expires_at && r.status === 'pending_payment' && (
                                                            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
                                                                <Clock className="size-4 shrink-0" />
                                                                <span>
                                                                    Selesaikan pembayaran sebelum <strong className="tabular-nums">{r.hold_expires_at}</strong> agar pesanan tidak kedaluwarsa.
                                                                </span>
                                                            </div>
                                                        )}

                                                        {/* RESCHEDULE HISTORY */}
                                                        {r.changes.length > 0 && (
                                                            <div className="bg-muted/40 space-y-2 rounded-xl border p-3">
                                                                <div className="text-muted-foreground text-[11px] font-semibold uppercase">
                                                                    Riwayat Perubahan Jadwal
                                                                </div>
                                                                {r.changes.map((c) => (
                                                                    <div
                                                                        key={c.id}
                                                                        className="flex flex-wrap items-center justify-between gap-2 text-xs"
                                                                    >
                                                                        <span>
                                                                            Usulan: {c.new_start_at} → {c.new_end_at}{' '}
                                                                            {c.reason ? `(${c.reason})` : ''}
                                                                        </span>
                                                                        <StatusBadge status={c.status} />
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}

                                                        {/* ACTION BAR */}
                                                        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                                                            <div className="flex flex-wrap gap-2">
                                                                {r.can_view_invoice && r.invoice_id && (
                                                                    <Button
                                                                        size="sm"
                                                                        variant={needsPayment ? 'default' : 'outline'}
                                                                        className="rounded-xl"
                                                                        asChild
                                                                    >
                                                                        <Link href={`/billing/invoices/${r.invoice_id}`}>
                                                                            <CreditCard className="mr-1.5 size-4" />
                                                                            {r.invoice_status === 'UNPAID' ? 'Bayar Sekarang' : 'Lihat Tagihan'}
                                                                            {r.invoice_status === 'UNPAID' && <ArrowRight className="ml-1 size-3.5" />}
                                                                        </Link>
                                                                    </Button>
                                                                )}
                                                                {r.can_create_invoice && (
                                                                    <Button
                                                                        size="sm"
                                                                        className="rounded-xl"
                                                                        onClick={() => router.post(`/reservations/${r.id}/invoice`)}
                                                                    >
                                                                        <CreditCard className="mr-1.5 size-4" />
                                                                        Bayar Sekarang
                                                                        <ArrowRight className="ml-1 size-3.5" />
                                                                    </Button>
                                                                )}
                                                                {r.rental_id && (
                                                                    <Button size="sm" variant="outline" className="rounded-xl" asChild>
                                                                        <Link href={`/rentals/${r.rental_id}`}>
                                                                            <KeyRound className="mr-1.5 size-4" />
                                                                            Detail Sewa ({r.rental_code ?? `#${r.rental_id}`})
                                                                        </Link>
                                                                    </Button>
                                                                )}
                                                                {r.status !== 'cancelled' && r.status !== 'expired' && (
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="rounded-xl"
                                                                        onClick={() => {
                                                                            setRescheduleTarget(r);
                                                                            rescheduleForm.setData({
                                                                                new_start_at: r.start_at.replace(' ', 'T'),
                                                                                new_end_at: r.end_at.replace(' ', 'T'),
                                                                                reason: '',
                                                                            });
                                                                        }}
                                                                    >
                                                                        Ubah Jadwal
                                                                    </Button>
                                                                )}
                                                            </div>

                                                            {r.can_cancel && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className="text-destructive hover:bg-destructive/10 hover:text-destructive rounded-xl"
                                                                    onClick={() => handleCancel(r)}
                                                                >
                                                                    Batalkan Pesanan
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </Card>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {rescheduleDialog}
                </div>
            </AppLayout>
        );
    }

    // STAFF / ADMIN VIEW
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Daftar Reservasi" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Daftar Reservasi"
                    description="Menampilkan reservasi sesuai hak akses peran dan cakupan cabang Anda."
                    actions={
                        canCreate ? (
                            <Button asChild size="sm">
                                <Link href="/reservations/create">
                                    <CalendarPlus className="size-4" />
                                    Buat Reservasi
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Reservasi" value={reservations.length} icon={CalendarRange} />
                    <StatCard label="Terkonfirmasi" value={confirmedCount} icon={CalendarCheck} />
                    <StatCard label="Menunggu Pembayaran" value={pendingCount} icon={CalendarClock} />
                </div>

                {visibleReservations.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={CalendarRange}
                            title="Belum ada data reservasi"
                            description="Belum ada reservasi pada cakupan akses Anda."
                        />
                    </Card>
                ) : (
                    <div className="grid gap-4">
                        {visibleReservations.map((r) => (
                            <Card key={r.id} className="interactive-card rounded-2xl">
                                <CardHeader className="pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-base">{r.booking_code}</CardTitle>
                                            <StatusBadge status={r.status} />
                                        </div>
                                        <div className="text-muted-foreground text-xs">
                                            Pelanggan #{r.customer_id} • {r.vehicle_label ?? `Unit #${r.vehicle_id}`}
                                        </div>
                                    </div>
                                    <CardDescription>
                                        Ambil: {r.branch_name}
                                        {r.return_branch_name ? ` • Kembali: ${r.return_branch_name}` : ''}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 text-sm">
                                    <div className="flex flex-wrap gap-x-6 gap-y-1 tabular-nums">
                                        <span>
                                            <strong>Mulai:</strong> {r.start_at}
                                        </span>
                                        <span>
                                            <strong>Selesai:</strong> {r.end_at}
                                        </span>
                                        {r.quoted_total && (
                                            <span>
                                                <strong>Total:</strong> {formatRupiah(r.quoted_total)}
                                            </span>
                                        )}
                                    </div>

                                    {r.changes.length > 0 && (
                                        <div className="bg-muted/50 space-y-2 rounded-xl p-3">
                                            <div className="text-xs font-medium uppercase">Riwayat Perubahan Jadwal</div>
                                            {r.changes.map((c) => (
                                                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                                    <span>
                                                        Usulan: {c.new_start_at} → {c.new_end_at} {c.reason ? `(${c.reason})` : ''}
                                                    </span>
                                                    <div className="flex items-center gap-2">
                                                        <StatusBadge status={c.status} />
                                                        {c.status === 'pending' && r.can_approve && (
                                                            <>
                                                                <Button size="sm" variant="outline" onClick={() => handleDecideChange(c.id, true)}>
                                                                    Setujui
                                                                </Button>
                                                                <Button size="sm" variant="destructive" onClick={() => handleDecideChange(c.id, false)}>
                                                                    Tolak
                                                                </Button>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="flex flex-wrap gap-2 border-t pt-3">
                                        {r.can_view_invoice && r.invoice_id && (
                                            <Button size="sm" className="rounded-xl" asChild>
                                                <Link href={`/billing/invoices/${r.invoice_id}`}>
                                                    <CreditCard className="mr-1.5 h-4 w-4" />
                                                    {r.invoice_status === 'UNPAID' ? 'Bayar Sekarang' : 'Lihat Tagihan'}
                                                </Link>
                                            </Button>
                                        )}
                                        {r.can_create_invoice && (
                                            <Button size="sm" className="rounded-xl" onClick={() => router.post(`/reservations/${r.id}/invoice`)}>
                                                <CreditCard className="mr-1.5 h-4 w-4" />
                                                Terbitkan Tagihan
                                            </Button>
                                        )}
                                        {r.can_pickup && (
                                            <Button size="sm" className="rounded-xl" asChild>
                                                <Link href={`/reservations/${r.id}/pickup`}>
                                                    <KeyRound className="mr-1.5 h-4 w-4" />
                                                    Mulai Serah Terima
                                                </Link>
                                            </Button>
                                        )}
                                        {r.rental_id && (
                                            <Button size="sm" variant="outline" className="rounded-xl" asChild>
                                                <Link href={`/rentals/${r.rental_id}`}>
                                                    <KeyRound className="mr-1.5 h-4 w-4" />
                                                    Detail Sewa ({r.rental_code ?? `#${r.rental_id}`})
                                                </Link>
                                            </Button>
                                        )}
                                        {r.status !== 'cancelled' && r.status !== 'expired' && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="rounded-xl"
                                                onClick={() => {
                                                    setRescheduleTarget(r);
                                                    rescheduleForm.setData({
                                                        new_start_at: r.start_at.replace(' ', 'T'),
                                                        new_end_at: r.end_at.replace(' ', 'T'),
                                                        reason: '',
                                                    });
                                                }}
                                            >
                                                Ubah Jadwal
                                            </Button>
                                        )}
                                        {r.can_cancel && (
                                            <Button size="sm" variant="destructive" className="rounded-xl" onClick={() => handleCancel(r)}>
                                                Batalkan Pesanan
                                            </Button>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}

                {rescheduleDialog}
            </PageShell>
        </AppLayout>
    );
}
