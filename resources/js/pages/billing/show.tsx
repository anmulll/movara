import { FlashBanner } from '@/components/flash-banner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, CreditCard, ExternalLink, Info, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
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

function badgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    if (status === 'PAID' || status === 'PROCESSED') return 'default';
    if (status === 'FAILED' || status === 'EXPIRED' || status === 'CANCELLED' || status === 'REJECTED') return 'destructive';
    if (status === 'REFUNDED') return 'outline';
    return 'secondary';
}

function formatMoney(amount: string, currency: string): string {
    const num = Number(amount);
    if (Number.isNaN(num)) return `${currency} ${amount}`;
    return `${currency} ${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num)}`;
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

    const handlePay = () => {
        payForm.post(`/billing/invoices/${invoice.id}/payments`);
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
            <div className="flex flex-1 flex-col gap-4 p-4">
                <FlashBanner />

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Button size="sm" variant="outline" asChild>
                            <Link href="/billing/invoices">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Kembali
                            </Link>
                        </Button>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl font-semibold">{invoice.invoice_number}</h1>
                                <Badge variant={badgeVariant(invoice.status)}>{invoice.status}</Badge>
                            </div>
                            <p className="text-muted-foreground text-sm">
                                {invoice.branch_name}
                                {invoice.booking_code ? ` • Booking ${invoice.booking_code} (${invoice.reservation_status})` : ''}
                            </p>
                        </div>
                    </div>

                    {invoice.can_pay && (
                        <Button onClick={handlePay} disabled={payForm.processing}>
                            <CreditCard className="mr-2 h-4 w-4" />
                            {payForm.processing ? 'Membuat Checkout DOKU...' : 'Bayar via DOKU Checkout'}
                        </Button>
                    )}
                </div>

                {activePendingPayment && invoice.status === 'UNPAID' && (
                    <Alert>
                        <Info className="h-4 w-4" />
                        <AlertTitle>Payment Attempt Aktif Tersedia</AlertTitle>
                        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                            <span>
                                Order <strong>{activePendingPayment.merchant_order_id}</strong> menunggu pembayaran. Anda dapat melanjutkan ke
                                halaman DOKU Checkout atau membuat attempt baru.
                            </span>
                            <Button size="sm" variant="outline" asChild>
                                <a href={activePendingPayment.payment_url ?? '#'} target="_blank" rel="noreferrer">
                                    Lanjutkan ke DOKU <ExternalLink className="ml-2 h-3.5 w-3.5" />
                                </a>
                            </Button>
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle className="text-base">Rincian Tagihan</CardTitle>
                            <CardDescription>Snapshot komponen biaya untuk invoice ini.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="divide-y rounded-md border">
                                {invoice.items.map((item) => (
                                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                                        <div>
                                            <div className="font-medium">{item.description}</div>
                                            <div className="text-muted-foreground text-xs">
                                                Qty: {item.quantity} × {formatMoney(item.unit_amount, invoice.currency)}
                                            </div>
                                        </div>
                                        <div className="font-medium">{formatMoney(item.line_total, invoice.currency)}</div>
                                    </div>
                                ))}
                            </div>

                            <div className="space-y-1.5 border-t pt-3 text-sm">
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
                                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                                    <span>Total Tagihan</span>
                                    <span>{formatMoney(invoice.total_amount, invoice.currency)}</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Informasi Invoice</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Status</span>
                                <Badge variant={badgeVariant(invoice.status)}>{invoice.status}</Badge>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Diterbitkan</span>
                                <span>{invoice.issued_at ?? '-'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Batas Waktu</span>
                                <span>{invoice.due_at ?? '-'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-muted-foreground">Terverifikasi Lunas</span>
                                <span>{invoice.paid_at ?? '-'}</span>
                            </div>
                            <div className="bg-muted/50 text-muted-foreground mt-3 flex items-start gap-2 rounded-md p-3 text-xs">
                                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>
                                    Status pembayaran <strong>PAID</strong> hanya ditetapkan setelah backend memverifikasi HTTP Notification
                                    dari server DOKU.
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Riwayat Payment Attempt & Refund</CardTitle>
                        <CardDescription>Daftar permintaan pembayaran DOKU Checkout dan transaksi refund terkait.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {invoice.payments.length === 0 ? (
                            <p className="text-muted-foreground text-sm">Belum ada payment attempt untuk invoice ini.</p>
                        ) : (
                            <div className="grid gap-3">
                                {invoice.payments.map((p) => (
                                    <div key={p.id} className="space-y-3 rounded-md border p-3 text-sm">
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium">{p.merchant_order_id}</span>
                                                    <Badge variant={badgeVariant(p.status)}>{p.status}</Badge>
                                                </div>
                                                <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
                                                    <span>Nominal: {formatMoney(p.amount, p.currency)}</span>
                                                    <span>Dibuat: {p.created_at ?? '-'}</span>
                                                    {p.provider_reference && <span>Ref DOKU: {p.provider_reference}</span>}
                                                    {p.expires_at && <span>Expired: {p.expires_at}</span>}
                                                    {p.verified_at && <span>Diverifikasi: {p.verified_at}</span>}
                                                </div>
                                                {p.failure_reason && <div className="text-destructive text-xs">Catatan: {p.failure_reason}</div>}
                                            </div>

                                            <div className="flex flex-wrap gap-2">
                                                {p.status === 'PENDING' && p.payment_url && (
                                                    <Button size="sm" variant="outline" asChild>
                                                        <a href={p.payment_url} target="_blank" rel="noreferrer">
                                                            Buka DOKU Checkout <ExternalLink className="ml-2 h-3.5 w-3.5" />
                                                        </a>
                                                    </Button>
                                                )}
                                                {p.can_reconcile && (
                                                    <Button
                                                        size="sm"
                                                        variant="secondary"
                                                        onClick={() => router.post(`/billing/payments/${p.id}/reconcile`)}
                                                    >
                                                        <RefreshCw className="mr-2 h-3.5 w-3.5" />
                                                        Rekonsiliasi Status
                                                    </Button>
                                                )}
                                                {p.can_request_refund && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setRefundTarget(p);
                                                            refundForm.setData({ amount: p.amount, reason: '' });
                                                        }}
                                                    >
                                                        <RotateCcw className="mr-2 h-3.5 w-3.5" />
                                                        Ajukan Refund
                                                    </Button>
                                                )}
                                            </div>
                                        </div>

                                        {p.refunds.length > 0 && (
                                            <div className="bg-muted/40 space-y-2 rounded-md p-3">
                                                <div className="text-xs font-medium uppercase">Histori Refund</div>
                                                {p.refunds.map((rf) => (
                                                    <div
                                                        key={rf.id}
                                                        className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs first:border-t-0 first:pt-0"
                                                    >
                                                        <div className="space-y-0.5">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-medium">{rf.refund_reference}</span>
                                                                <Badge variant={badgeVariant(rf.status)}>{rf.status}</Badge>
                                                                <span>{formatMoney(rf.amount, rf.currency)}</span>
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
                                                                    onClick={() => router.post(`/billing/refunds/${rf.id}/approve`)}
                                                                >
                                                                    Setujui & Proses
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant="destructive"
                                                                    onClick={() => {
                                                                        setRejectTarget(rf);
                                                                        rejectForm.reset();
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
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Log HTTP Notification DOKU (Tersanitasi)</CardTitle>
                            <CardDescription>
                                Riwayat callback webhook yang diterima backend untuk payment attempt pada invoice ini.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {invoice.notifications.length === 0 ? (
                                <p className="text-muted-foreground text-sm">Belum ada HTTP Notification yang tercatat.</p>
                            ) : (
                                <div className="grid gap-2">
                                    {invoice.notifications.map((n) => (
                                        <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-xs">
                                            <div className="space-y-0.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium">{n.provider_event_key}</span>
                                                    <Badge variant={n.processing_status === 'PROCESSED' ? 'default' : 'secondary'}>
                                                        {n.processing_status}
                                                    </Badge>
                                                    <Badge variant={n.signature_valid ? 'outline' : 'destructive'}>
                                                        {n.signature_valid ? 'Signature Valid' : 'Signature Invalid'}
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
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Ajukan Permintaan Refund</DialogTitle>
                            <DialogDescription>
                                Payment {refundTarget?.merchant_order_id}. Permintaan akan ditinjau oleh Finance Staff / Manager Cabang.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitRefundRequest} className="space-y-3">
                            <div>
                                <Label htmlFor="refund_amount">Nominal Refund ({refundTarget?.currency})</Label>
                                <Input
                                    id="refund_amount"
                                    type="number"
                                    step="0.01"
                                    min="1"
                                    value={refundForm.data.amount}
                                    onChange={(e) => refundForm.setData('amount', e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <Label htmlFor="refund_reason">Alasan Refund</Label>
                                <Input
                                    id="refund_reason"
                                    value={refundForm.data.reason}
                                    onChange={(e) => refundForm.setData('reason', e.target.value)}
                                    placeholder="Contoh: Pembatalan sesuai kebijakan atau kelebihan bayar"
                                    required
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={refundForm.processing}>
                                    {refundForm.processing ? 'Mengirim...' : 'Kirim Permintaan Refund'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                <Dialog open={rejectTarget !== null} onOpenChange={(o) => !o && setRejectTarget(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Tolak Permintaan Refund</DialogTitle>
                            <DialogDescription>Masukkan alasan penolakan untuk {rejectTarget?.refund_reference}.</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitRejectRefund} className="space-y-3">
                            <div>
                                <Label htmlFor="rejection_reason">Alasan Penolakan</Label>
                                <Input
                                    id="rejection_reason"
                                    value={rejectForm.data.rejection_reason}
                                    onChange={(e) => rejectForm.setData('rejection_reason', e.target.value)}
                                    required
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" variant="destructive" disabled={rejectForm.processing}>
                                    {rejectForm.processing ? 'Memproses...' : 'Tolak Refund'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
