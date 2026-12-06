import { FlashBanner } from '@/components/flash-banner';
import { EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { CalendarCheck, CalendarClock, CalendarPlus, CalendarRange, Car, CreditCard, KeyRound } from 'lucide-react';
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
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Reservasi', href: '/reservations' },
];

function statusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    if (status === 'confirmed') return 'default';
    if (status === 'cancelled' || status === 'expired') return 'destructive';
    return 'secondary';
}

const STAFF_ROLES = new Set(['Admin Rental', 'Manager Cabang', 'Finance Staff', 'Teknisi', 'Owner', 'System Administrator']);

function tripStepIndex(status: string, invoiceStatus: string | null): number {
    if (status === 'cancelled' || status === 'expired') return 0;
    if (status === 'confirmed') return 3;
    if (invoiceStatus === 'PAID') return 3;
    if (status === 'pending_payment' || status === 'on_hold' || status === 'booked') return 2;
    return 1;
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
    const [tripTab, setTripTab] = useState<'all' | 'active' | 'closed'>('all');
    const [rescheduleTarget, setRescheduleTarget] = useState<ReservationItem | null>(null);
    const rescheduleForm = useForm({
        new_start_at: '',
        new_end_at: '',
        reason: '',
    });

    const visibleReservations = useMemo(() => {
        if (!isCustomerOnly || tripTab === 'all') return reservations;
        if (tripTab === 'active') {
            return reservations.filter((r) => !['cancelled', 'expired'].includes(r.status));
        }
        return reservations.filter((r) => ['cancelled', 'expired'].includes(r.status));
    }, [reservations, isCustomerOnly, tripTab]);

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

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Reservasi" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title={isCustomerOnly ? 'Perjalanan Saya' : 'Daftar Reservasi'}
                    description={
                        isCustomerOnly
                            ? 'Pantau status booking, selesaikan pembayaran DOKU, atau ajukan perubahan jadwal perjalanan Anda.'
                            : 'Menampilkan reservasi sesuai hak akses role dan cakupan cabang Anda.'
                    }
                    actions={
                        <>
                            {isCustomerOnly && (
                                <Button asChild size="sm" variant="outline">
                                    <Link href="/billing/invoices">
                                        <CreditCard className="size-4" />
                                        Semua Tagihan
                                    </Link>
                                </Button>
                            )}
                            {canCreate && (
                                <Button asChild size="sm">
                                    <Link href={isCustomerOnly ? '/catalog' : '/reservations/create'}>
                                        {isCustomerOnly ? <Car className="size-4" /> : <CalendarPlus className="size-4" />}
                                        {isCustomerOnly ? 'Cari Armada' : 'Buat Booking'}
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                {!isCustomerOnly ? (
                    <div className="grid gap-4 sm:grid-cols-3">
                        <StatCard label="Total Reservasi" value={reservations.length} icon={CalendarRange} />
                        <StatCard label="Terkonfirmasi" value={confirmedCount} icon={CalendarCheck} />
                        <StatCard label="Menunggu Pembayaran / Hold" value={pendingCount} icon={CalendarClock} />
                    </div>
                ) : (
                    <div className="border-border inline-flex w-fit rounded-full border p-1 text-xs">
                        {[
                            { id: 'all', label: `Semua (${reservations.length})` },
                            {
                                id: 'active',
                                label: `Aktif & Mendatang (${reservations.filter((r) => !['cancelled', 'expired'].includes(r.status)).length})`,
                            },
                            {
                                id: 'closed',
                                label: `Dibatalkan / Kedaluwarsa (${reservations.filter((r) => ['cancelled', 'expired'].includes(r.status)).length})`,
                            },
                        ].map((opt) => (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => setTripTab(opt.id as 'all' | 'active' | 'closed')}
                                className={`rounded-full px-3.5 py-1 transition-colors ${
                                    tripTab === opt.id ? 'bg-primary text-primary-foreground font-medium' : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                )}

                {visibleReservations.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={CalendarRange}
                            title="Belum ada data perjalanan"
                            description={
                                canCreate
                                    ? 'Jelajahi katalog armada kami dan mulai perjalanan pertama Anda.'
                                    : 'Belum ada reservasi pada cakupan akses Anda.'
                            }
                            action={
                                canCreate ? (
                                    <Button asChild size="sm">
                                        <Link href={isCustomerOnly ? '/catalog' : '/reservations/create'}>
                                            {isCustomerOnly ? 'Jelajahi Armada' : 'Buat Booking'}
                                        </Link>
                                    </Button>
                                ) : undefined
                            }
                        />
                    </Card>
                ) : (
                    <div className="grid gap-4">
                        {visibleReservations.map((r) => {
                            const step = tripStepIndex(r.status, r.invoice_status);
                            return (
                            <Card key={r.id} className={isCustomerOnly ? 'interactive-card rounded-2xl' : undefined}>
                                <CardHeader className="pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-base">{r.booking_code}</CardTitle>
                                            <StatusBadge status={r.status} />
                                        </div>
                                        <div className="text-muted-foreground text-xs">
                                            {isCustomerOnly ? `Unit #${r.vehicle_id}` : `Customer #${r.customer_id} • Kendaraan #${r.vehicle_id}`}
                                        </div>
                                    </div>
                                    <CardDescription>
                                        Ambil: {r.branch_name}
                                        {r.return_branch_name ? ` • Kembali: ${r.return_branch_name}` : ''}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 text-sm">
                                    {isCustomerOnly && step > 0 && (
                                        <div className="grid grid-cols-3 gap-2 pb-1 text-[11px]">
                                            {[
                                                { n: 1, label: '1. Dipesan' },
                                                { n: 2, label: '2. Pembayaran' },
                                                { n: 3, label: '3. Siap Diambil' },
                                            ].map((st) => (
                                                <div key={st.n} className="space-y-1">
                                                    <div
                                                        className={`h-1.5 w-full rounded-full ${
                                                            step >= st.n ? 'bg-primary' : 'bg-muted'
                                                        }`}
                                                    />
                                                    <span className={step >= st.n ? 'font-medium text-foreground' : 'text-muted-foreground'}>
                                                        {st.label}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap gap-x-6 gap-y-1">
                                        <span>
                                            <strong>Mulai:</strong> {r.start_at}
                                        </span>
                                        <span>
                                            <strong>Selesai:</strong> {r.end_at}
                                        </span>
                                        {r.hold_expires_at && r.status === 'pending_payment' && (
                                            <span className="text-amber-600 dark:text-amber-400">
                                                <strong>Hold s/d:</strong> {r.hold_expires_at}
                                            </span>
                                        )}
                                        {r.quoted_total && (
                                            <span>
                                                <strong>Total:</strong> {r.currency} {r.quoted_total}
                                            </span>
                                        )}
                                    </div>

                                    {r.changes.length > 0 && (
                                        <div className="bg-muted/50 space-y-2 rounded-md p-3">
                                            <div className="text-xs font-medium uppercase">Riwayat Perubahan Jadwal</div>
                                            {r.changes.map((c) => (
                                                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                                    <span>
                                                        Usulan: {c.new_start_at} → {c.new_end_at}{' '}
                                                        {c.reason ? `(${c.reason})` : ''}
                                                    </span>
                                                    <div className="flex items-center gap-2">
                                                        <StatusBadge status={c.status} />
                                                        {c.status === 'pending' && r.can_approve && (
                                                            <>
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() => handleDecideChange(c.id, true)}
                                                                >
                                                                    Setujui
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant="destructive"
                                                                    onClick={() => handleDecideChange(c.id, false)}
                                                                >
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
                                            <Button
                                                size="sm"
                                                className="rounded-xl"
                                                onClick={() => router.post(`/reservations/${r.id}/invoice`)}
                                            >
                                                <CreditCard className="mr-1.5 h-4 w-4" />
                                                Bayar Sekarang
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
                            );
                        })}
                    </div>
                )}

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
            </PageShell>
        </AppLayout>
    );
}
