import { FlashBanner } from '@/components/flash-banner';
import { EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { CalendarCheck, CalendarClock, CalendarPlus, CalendarRange, CreditCard, KeyRound } from 'lucide-react';
import { useState } from 'react';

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

export default function ReservationsIndex({
    reservations,
    canCreate,
}: {
    reservations: ReservationItem[];
    canCreate: boolean;
}) {
    const [rescheduleTarget, setRescheduleTarget] = useState<ReservationItem | null>(null);
    const rescheduleForm = useForm({
        new_start_at: '',
        new_end_at: '',
        reason: '',
    });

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
                    title="Daftar Reservasi"
                    description="Menampilkan reservasi sesuai hak akses role dan cakupan cabang Anda."
                    actions={
                        canCreate ? (
                            <Button asChild size="sm">
                                <Link href="/reservations/create">
                                    <CalendarPlus className="size-4" />
                                    Buat Booking
                                </Link>
                            </Button>
                        ) : undefined
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Reservasi" value={reservations.length} icon={CalendarRange} />
                    <StatCard label="Terkonfirmasi" value={confirmedCount} icon={CalendarCheck} />
                    <StatCard label="Menunggu Pembayaran / Hold" value={pendingCount} icon={CalendarClock} />
                </div>

                {reservations.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={CalendarRange}
                            title="Belum ada data reservasi"
                            description={
                                canCreate
                                    ? 'Silakan buat booking baru untuk menguji alur reservasi dan pengecekan availability.'
                                    : 'Belum ada reservasi pada cakupan akses Anda.'
                            }
                            action={
                                canCreate ? (
                                    <Button asChild size="sm">
                                        <Link href="/reservations/create">Buat Booking</Link>
                                    </Button>
                                ) : undefined
                            }
                        />
                    </Card>
                ) : (
                    <div className="grid gap-3">
                        {reservations.map((r) => (
                            <Card key={r.id}>
                                <CardHeader className="pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-base">{r.booking_code}</CardTitle>
                                            <StatusBadge status={r.status} />
                                        </div>
                                        <div className="text-muted-foreground text-xs">
                                            Customer #{r.customer_id} • Kendaraan #{r.vehicle_id}
                                        </div>
                                    </div>
                                    <CardDescription>
                                        Pickup: {r.branch_name}
                                        {r.return_branch_name ? ` • Return: ${r.return_branch_name}` : ''}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 text-sm">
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

                                    <div className="flex flex-wrap gap-2">
                                        {r.can_view_invoice && r.invoice_id && (
                                            <Button size="sm" asChild>
                                                <Link href={`/billing/invoices/${r.invoice_id}`}>
                                                    <CreditCard className="mr-2 h-4 w-4" />
                                                    {r.invoice_status === 'UNPAID' ? 'Bayar Invoice' : `Invoice (${r.invoice_status})`}
                                                </Link>
                                            </Button>
                                        )}
                                        {r.can_create_invoice && (
                                            <Button
                                                size="sm"
                                                onClick={() => router.post(`/reservations/${r.id}/invoice`)}
                                            >
                                                <CreditCard className="mr-2 h-4 w-4" />
                                                Buat Invoice & Bayar
                                            </Button>
                                        )}
                                        {r.can_pickup && (
                                            <Button size="sm" asChild>
                                                <Link href={`/reservations/${r.id}/pickup`}>
                                                    <KeyRound className="mr-2 h-4 w-4" />
                                                    Mulai Pickup
                                                </Link>
                                            </Button>
                                        )}
                                        {r.rental_id && (
                                            <Button size="sm" variant="outline" asChild>
                                                <Link href={`/rentals/${r.rental_id}`}>
                                                    <KeyRound className="mr-2 h-4 w-4" />
                                                    Rental ({r.rental_code ?? `#${r.rental_id}`})
                                                </Link>
                                            </Button>
                                        )}
                                        {r.status !== 'cancelled' && r.status !== 'expired' && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                    setRescheduleTarget(r);
                                                    rescheduleForm.setData({
                                                        new_start_at: r.start_at.replace(' ', 'T'),
                                                        new_end_at: r.end_at.replace(' ', 'T'),
                                                        reason: '',
                                                    });
                                                }}
                                            >
                                                Ajukan Ubah Jadwal
                                            </Button>
                                        )}
                                        {r.can_cancel && (
                                            <Button size="sm" variant="destructive" onClick={() => handleCancel(r)}>
                                                Batalkan Booking
                                            </Button>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}

                <Dialog open={rescheduleTarget !== null} onOpenChange={(o) => !o && setRescheduleTarget(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Ajukan Perubahan Jadwal</DialogTitle>
                            <DialogDescription>
                                Booking {rescheduleTarget?.booking_code}. Sistem akan memeriksa ulang ketersediaan kendaraan.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitReschedule} className="space-y-3">
                            <div>
                                <Label htmlFor="new_start_at">Waktu Mulai Baru</Label>
                                <Input
                                    id="new_start_at"
                                    type="datetime-local"
                                    value={rescheduleForm.data.new_start_at}
                                    onChange={(e) => rescheduleForm.setData('new_start_at', e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <Label htmlFor="new_end_at">Waktu Selesai Baru</Label>
                                <Input
                                    id="new_end_at"
                                    type="datetime-local"
                                    value={rescheduleForm.data.new_end_at}
                                    onChange={(e) => rescheduleForm.setData('new_end_at', e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <Label htmlFor="reason">Alasan</Label>
                                <Input
                                    id="reason"
                                    value={rescheduleForm.data.reason}
                                    onChange={(e) => rescheduleForm.setData('reason', e.target.value)}
                                    placeholder="Opsional"
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={rescheduleForm.processing}>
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
