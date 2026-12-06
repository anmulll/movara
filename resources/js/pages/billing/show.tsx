import { FlashBanner } from '@/components/flash-banner';
import { PageHeader, PageShell, StatusBadge } from '@/components/studio-ui';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, CreditCard, ExternalLink, Info, MessageCircle, Printer, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

interface InvoiceItemRow {
    id: number;
    source_type: string;
    description: string;
    quantity: string;
    unit_amount: string;
    line_total: string;
}

interface RefundRow {
    id: number;
    refund_reference: string;
    amount: string;
    currency: string;
    status: string;
    reason: string;
    provider_refund_reference: string | null;
    requested_by_name: string | null;
    approved_by_name: string | null;
    approved_at: string | null;
    processed_at: string | null;
    rejection_reason: string | null;
    can_decide: boolean;
}

interface PaymentAttemptRow {
    id: number;
    provider_code: string;
    merchant_order_id: string;
    provider_reference: string | null;
    payment_url: string | null;
    amount: string;
    currency: string;
    status: string;
    expires_at: string | null;
    verified_at: string | null;
    failure_reason: string | null;
    created_at: string | null;
    can_reconcile: boolean;
    can_request_refund: boolean;
    refunds: RefundRow[];
}

interface NotificationLogRow {
    id: number;
    provider_event_key: string;
    signature_valid: boolean;
    processing_status: string;
    error_message: string | null;
    received_at: string | null;
    processed_at: string | null;
}

interface InvoiceDetail {
    id: number;
    invoice_number: string;
    customer_id: number;
    reservation_id: number | null;
    booking_code: string | null;
    reservation_status: string | null;
    branch_name: string;
    subtotal: string;
    discount_total: string;
    additional_charges: string;
    total_amount: string;
    currency: string;
    status: string;
    issued_at: string | null;
    due_at: string | null;
    paid_at: string | null;
    can_pay: boolean;
    can_view_notifications: boolean;
    items: InvoiceItemRow[];
    payments: PaymentAttemptRow[];
    notifications: NotificationLogRow[];
}

function formatMoney(amount: string, currency: string): string {
    const num = Number(amount);
    if (Number.isNaN(num)) return `${currency} ${amount}`;
    const prefix = currency === 'IDR' ? 'Rp' : currency;
    const isWhole = Math.abs(num - Math.round(num)) < 0.005;
    return `${prefix} ${new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: isWhole ? 0 : 2,
        maximumFractionDigits: isWhole ? 0 : 2,
    }).format(num)}`;
}

export default function BillingShow({ invoice }: { invoice: InvoiceDetail }) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pembayaran & Invoice', href: '/billing/invoices' },
        { title: invoice.invoice_number, href: `/billing/invoices/${invoice.id}` },
    ];

    const payForm = useForm({
        redirect_to_gateway: true,
    });

    const [refundTarget, setRefundTarget] = useState<PaymentAttemptRow | null>(null);
    const refundForm = useForm({
        amount: '',
        reason: '',
    });

    const [rejectTarget, setRejectTarget] = useState<RefundRow | null>(null);
    const rejectForm = useForm({
        rejection_reason: '',
    });

    const [approveTarget, setApproveTarget] = useState<RefundRow | null>(null);
    const [approvingRefund, setApprovingRefund] = useState(false);

    const handlePay = () => {
        payForm.post(`/billing/invoices/${invoice.id}/payments`);
    };

    const confirmApproveRefund = () => {
        if (!approveTarget) return;
        setApprovingRefund(true);
        router.post(
            `/billing/refunds/${approveTarget.id}/approve`,
            {},
            {
                onFinish: () => {
                    setApprovingRefund(false);
                    setApproveTarget(null);
                },
            },
        );
    };

    const submitRefundRequest = (e: React.FormEvent) => {
        e.preventDefault();
        if (!refundTarget) return;
        refundForm.post(`/billing/payments/${refundTarget.id}/refunds`, {
            onSuccess: () => {
                setRefundTarget(null);
                refundForm.reset();
            },
        });
    };

    const submitRejectRefund = (e: React.FormEvent) => {
        e.preventDefault();
        if (!rejectTarget) return;
        rejectForm.post(`/billing/refunds/${rejectTarget.id}/reject`, {
            onSuccess: () => {
                setRejectTarget(null);
                rejectForm.reset();
            },
        });
    };

    const activePendingPayment = invoice.payments.find((p) => p.status === 'PENDING' && p.payment_url);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Invoice ${invoice.invoice_number}`} />
            <PageShell>
                <FlashBanner />

                <div className="print-only mb-6 border-b pb-4">
                    <div className="flex items-start justify-between">
                        <div>
                            <div className="text-xl font-bold tracking-tight">MOVARA</div>
                            <div className="text-xs text-neutral-600">Layanan Rental Mobil Profesional • {invoice.branch_name}</div>
                        </div>
                        <div className="text-right">
                            <div className="font-mono text-base font-bold">{invoice.invoice_number}</div>
                            <div className="text-xs text-neutral-600">
                                Status: <strong>{invoice.status === 'PAID' ? 'LUNAS' : 'BELUM DIBAYAR'}</strong>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="no-print">
                    <PageHeader
                        title={invoice.invoice_number}
                        description={`${invoice.branch_name}${invoice.booking_code ? ` • Pesanan ${invoice.booking_code}` : ''}`}
                        badge={<StatusBadge status={invoice.status} />}
                        actions={
                            <>
                                <Button size="sm" variant="outline" className="rounded-xl" asChild>
                                    <Link href="/billing/invoices">
                                        <ArrowLeft className="size-4" />
                                        Kembali
                                    </Link>
                                </Button>
                                <Button size="sm" variant="outline" className="rounded-xl" onClick={() => window.print()}>
                                    <Printer className="size-4" />
                                    Cetak / PDF
                                </Button>
                                {invoice.can_pay && (
                                    <Button size="sm" className="rounded-xl" onClick={handlePay} disabled={payForm.processing}>
                                        <CreditCard className="size-4" />
                                        {payForm.processing ? 'Menyiapkan Pembayaran...' : 'Bayar via DOKU Checkout'}
                                    </Button>
                                )}
                            </>
                        }
                    />
                </div>

                {activePendingPayment && invoice.status === 'UNPAID' && (
                    <Alert className="rounded-2xl">
                        <Info className="h-4 w-4" />
                        <AlertTitle>Sesi Pembayaran Aktif Tersedia</AlertTitle>
                        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                                Transaksi <strong>{activePendingPayment.merchant_order_id}</strong> masih menunggu pembayaran. Lanjutkan ke halaman
                                DOKU Checkout atau buat sesi pembayaran baru.
                            </span>
                            <Button size="sm" variant="outline" className="rounded-xl" asChild>
                                <a href={activePendingPayment.payment_url ?? '#'} target="_blank" rel="noreferrer">
                                    Lanjutkan ke DOKU <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                                </a>
                            </Button>
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-2 rounded-2xl">
                        <CardHeader>
                            <CardTitle className="text-base">Rincian Tagihan</CardTitle>
                            <CardDescription>Daftar komponen biaya untuk tagihan sewa Anda.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="divide-y rounded-xl border">
                                {invoice.items.map((item) => (
                                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-3.5 text-sm">
                                        <div>
                                            <div className="font-medium">{item.description}</div>
                                            <div className="text-muted-foreground text-xs tabular-nums">
                                                {item.quantity} × {formatMoney(item.unit_amount, invoice.currency)}
                                            </div>
                                        </div>
                                        <div className="font-medium tabular-nums">{formatMoney(item.line_total, invoice.currency)}</div>
                                    </div>
                                ))}
                            </div>

                            <div className="space-y-1.5 border-t pt-3 text-sm tabular-nums">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Subtotal</span>
                                    <span>{formatMoney(invoice.subtotal, invoice.currency)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Diskon</span>
                                    <span>- {formatMoney(invoice.discount_total, invoice.currency)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Biaya Tambahan</span>
                                    <span>{formatMoney(invoice.additional_charges, invoice.currency)}</span>
                                </div>
                                <div className="flex justify-between border-t pt-2.5 text-base font-semibold">
                                    <span>Total Tagihan</span>
                                    <span>{formatMoney(invoice.total_amount, invoice.currency)}</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="metric-card-surface rounded-2xl">
                        <CardHeader>
                            <CardTitle className="text-base">Informasi Tagihan</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2.5 text-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Status</span>
                                <StatusBadge status={invoice.status} />
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Diterbitkan</span>
                                <span className="tabular-nums">{invoice.issued_at ?? '-'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Batas Waktu</span>
                                <span className="tabular-nums">{invoice.due_at ?? '-'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Lunas Pada</span>
                                <span className="tabular-nums">{invoice.paid_at ?? '-'}</span>
                            </div>
                            <div className="bg-muted/50 text-muted-foreground mt-3 flex items-start gap-2 rounded-xl p-3 text-xs">
                                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>
                                    Status <strong>Lunas</strong> ditetapkan otomatis segera setelah konfirmasi pembayaran online diterima.
                                </span>
                            </div>
                            {invoice.can_pay && (
                                <Button
                                    className="no-print mt-2 h-11 w-full rounded-xl font-medium"
                                    onClick={handlePay}
                                    disabled={payForm.processing}
                                >
                                    <CreditCard className="mr-2 size-4" />
                                    {payForm.processing ? 'Menyiapkan Pembayaran...' : 'Bayar Sekarang via DOKU'}
                                </Button>
                            )}
                            <Button variant="outline" size="sm" className="no-print mt-1 h-9 w-full rounded-xl" asChild>
                                <a
                                    href={buildWhatsAppUrl(
                                        `Halo MOVARA ${invoice.branch_name}, saya butuh bantuan terkait tagihan ${invoice.invoice_number}${invoice.booking_code ? ` (Pesanan ${invoice.booking_code})` : ''}.`,
                                    )}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <MessageCircle className="mr-1.5 size-4 text-emerald-600" />
                                    Bantuan via WhatsApp
                                </a>
                            </Button>
                        </CardContent>
                    </Card>
                </div>

                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-base">Riwayat Pembayaran &amp; Pengembalian Dana</CardTitle>
                        <CardDescription>Daftar transaksi pembayaran DOKU Checkout serta pengajuan pengembalian dana terkait.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {invoice.payments.length === 0 ? (
                            <p className="text-muted-foreground text-sm">Belum ada transaksi pembayaran untuk tagihan ini.</p>
                        ) : (
                            <div className="grid gap-3">
                                {invoice.payments.map((p) => (
                                    <div key={p.id} className="space-y-3 rounded-xl border p-4 text-sm">
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono font-medium">{p.merchant_order_id}</span>
                                                    <StatusBadge status={p.status} />
                                                </div>
                                                <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
                                                    <span>Nominal: {formatMoney(p.amount, p.currency)}</span>
                                                    <span>Dibuat: {p.created_at ?? '-'}</span>
                                                    {p.provider_reference && <span>Ref DOKU: {p.provider_reference}</span>}
                                                    {p.expires_at && <span>Kedaluwarsa: {p.expires_at}</span>}
                                                    {p.verified_at && <span>Terverifikasi: {p.verified_at}</span>}
                                                </div>
                                                {p.failure_reason && <div className="text-destructive text-xs">Catatan: {p.failure_reason}</div>}
                                            </div>

                                            <div className="flex flex-wrap gap-2">
                                                {p.status === 'PENDING' && p.payment_url && (
                                                    <Button size="sm" variant="outline" className="rounded-xl" asChild>
                                                        <a href={p.payment_url} target="_blank" rel="noreferrer">
                                                            Buka DOKU Checkout <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                                                        </a>
                                                    </Button>
                                                )}
                                                {p.can_reconcile && (
                                                    <Button
                                                        size="sm"
                                                        variant="secondary"
                                                        className="rounded-xl"
                                                        onClick={() => router.post(`/billing/payments/${p.id}/reconcile`)}
                                                    >
                                                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                                                        Cocokkan Status
                                                    </Button>
                                                )}
                                                {p.can_request_refund && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="rounded-xl"
                                                        onClick={() => {
                                                            setRefundTarget(p);
                                                            refundForm.setData({ amount: p.amount, reason: '' });
                                                            refundForm.clearErrors();
                                                        }}
                                                    >
                                                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                                        Ajukan Pengembalian Dana
                                                    </Button>
                                                )}
                                            </div>
                                        </div>

                                        {p.refunds.length > 0 && (
                                            <div className="bg-muted/40 space-y-2.5 rounded-xl p-3.5">
                                                <div className="text-muted-foreground text-xs font-medium">Riwayat Pengembalian Dana</div>
                                                {p.refunds.map((rf) => (
                                                    <div
                                                        key={rf.id}
                                                        className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs first:border-t-0 first:pt-0"
                                                    >
                                                        <div className="space-y-0.5">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="font-mono font-medium">{rf.refund_reference}</span>
                                                                <StatusBadge status={rf.status} />
                                                                <span className="font-medium tabular-nums">{formatMoney(rf.amount, rf.currency)}</span>
                                                            </div>
                                                            <div className="text-muted-foreground">
                                                                Alasan: {rf.reason}
                                                                {rf.requested_by_name ? ` • Pemohon: ${rf.requested_by_name}` : ''}
                                                                {rf.approved_by_name ? ` • Keputusan: ${rf.approved_by_name}` : ''}
                                                                {rf.provider_refund_reference ? ` • Ref: ${rf.provider_refund_reference}` : ''}
                                                            </div>
                                                            {rf.rejection_reason && (
                                                                <div className="text-destructive">Alasan penolakan: {rf.rejection_reason}</div>
                                                            )}
                                                        </div>

                                                        {rf.can_decide && (
                                                            <div className="flex gap-2">
                                                                <Button
                                                                    size="sm"
                                                                    className="rounded-xl"
                                                                    onClick={() => setApproveTarget(rf)}
                                                                >
                                                                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                                                    Setujui &amp; Proses
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant="destructive"
                                                                    className="rounded-xl"
                                                                    onClick={() => {
                                                                        setRejectTarget(rf);
                                                                        rejectForm.reset();
                                                                        rejectForm.clearErrors();
                                                                    }}
                                                                >
                                                                    Tolak
                                                                </Button>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {invoice.can_view_notifications && (
                    <Card className="rounded-2xl">
                        <CardHeader>
                            <CardTitle className="text-base">Log Notifikasi Pembayaran (DOKU)</CardTitle>
                            <CardDescription>
                                Riwayat notifikasi otomatis dari penyedia pembayaran yang diterima sistem untuk tagihan ini.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {invoice.notifications.length === 0 ? (
                                <p className="text-muted-foreground text-sm">Belum ada notifikasi pembayaran yang tercatat.</p>
                            ) : (
                                <div className="grid gap-2">
                                    {invoice.notifications.map((n) => (
                                        <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs">
                                            <div className="space-y-0.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-mono font-medium">{n.provider_event_key}</span>
                                                    <StatusBadge status={n.processing_status} />
                                                    <Badge variant={n.signature_valid ? 'outline' : 'destructive'}>
                                                        {n.signature_valid ? 'Tanda Tangan Valid' : 'Tanda Tangan Tidak Valid'}
                                                    </Badge>
                                                </div>
                                                {n.error_message && <div className="text-destructive">{n.error_message}</div>}
                                            </div>
                                            <div className="text-muted-foreground">
                                                Diterima: {n.received_at ?? '-'}
                                                {n.processed_at ? ` • Diproses: ${n.processed_at}` : ''}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                <Dialog open={refundTarget !== null} onOpenChange={(o) => !o && setRefundTarget(null)}>
                    <DialogContent className="rounded-2xl">
                        <DialogHeader>
                            <DialogTitle>Ajukan Pengembalian Dana</DialogTitle>
                            <DialogDescription>
                                Transaksi {refundTarget?.merchant_order_id}. Pengajuan akan ditinjau oleh staf keuangan atau manajer cabang.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitRefundRequest} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="refund_amount">Nominal Pengembalian ({refundTarget?.currency === 'IDR' ? 'Rp' : refundTarget?.currency})</Label>
                                <Input
                                    id="refund_amount"
                                    type="number"
                                    step="0.01"
                                    min="1"
                                    className="h-10 rounded-xl tabular-nums"
                                    value={refundForm.data.amount}
                                    onChange={(e) => refundForm.setData('amount', e.target.value)}
                                    required
                                />
                                {refundForm.errors.amount && <p className="text-destructive text-xs">{refundForm.errors.amount}</p>}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="refund_reason">Alasan Pengembalian Dana</Label>
                                <Input
                                    id="refund_reason"
                                    className="h-10 rounded-xl"
                                    value={refundForm.data.reason}
                                    onChange={(e) => refundForm.setData('reason', e.target.value)}
                                    placeholder="Contoh: Pembatalan sesuai kebijakan atau kelebihan bayar"
                                    required
                                />
                                {refundForm.errors.reason && <p className="text-destructive text-xs">{refundForm.errors.reason}</p>}
                            </div>
                            <DialogFooter className="gap-2">
                                <Button type="button" variant="outline" className="rounded-xl" onClick={() => setRefundTarget(null)}>
                                    Batal
                                </Button>
                                <Button type="submit" className="rounded-xl" disabled={refundForm.processing}>
                                    {refundForm.processing ? 'Mengirim...' : 'Kirim Pengajuan'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                <Dialog open={approveTarget !== null} onOpenChange={(o) => !o && !approvingRefund && setApproveTarget(null)}>
                    <DialogContent className="rounded-2xl">
                        <DialogHeader>
                            <DialogTitle>Konfirmasi Persetujuan Pengembalian Dana</DialogTitle>
                            <DialogDescription>
                                Anda akan menyetujui dan memproses pengembalian dana{' '}
                                <strong>{approveTarget ? formatMoney(approveTarget.amount, approveTarget.currency) : ''}</strong> untuk referensi{' '}
                                <span className="font-mono font-medium">{approveTarget?.refund_reference}</span>. Tindakan ini tidak dapat dibatalkan.
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                className="rounded-xl"
                                disabled={approvingRefund}
                                onClick={() => setApproveTarget(null)}
                            >
                                Batal
                            </Button>
                            <Button type="button" className="rounded-xl" disabled={approvingRefund} onClick={confirmApproveRefund}>
                                {approvingRefund ? 'Memproses...' : 'Ya, Setujui & Proses'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                <Dialog open={rejectTarget !== null} onOpenChange={(o) => !o && setRejectTarget(null)}>
                    <DialogContent className="rounded-2xl">
                        <DialogHeader>
                            <DialogTitle>Tolak Pengajuan Pengembalian Dana</DialogTitle>
                            <DialogDescription>Masukkan alasan penolakan untuk referensi {rejectTarget?.refund_reference}.</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitRejectRefund} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="rejection_reason">Alasan Penolakan</Label>
                                <Input
                                    id="rejection_reason"
                                    className="h-10 rounded-xl"
                                    value={rejectForm.data.rejection_reason}
                                    onChange={(e) => rejectForm.setData('rejection_reason', e.target.value)}
                                    placeholder="Jelaskan alasan penolakan secara singkat"
                                    required
                                />
                                {rejectForm.errors.rejection_reason && (
                                    <p className="text-destructive text-xs">{rejectForm.errors.rejection_reason}</p>
                                )}
                            </div>
                            <DialogFooter className="gap-2">
                                <Button type="button" variant="outline" className="rounded-xl" onClick={() => setRejectTarget(null)}>
                                    Batal
                                </Button>
                                <Button type="submit" variant="destructive" className="rounded-xl" disabled={rejectForm.processing}>
                                    {rejectForm.processing ? 'Memproses...' : 'Tolak Pengajuan'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </AppLayout>
    );
}
