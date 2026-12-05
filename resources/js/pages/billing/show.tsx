import { FlashBanner } from '@/components/flash-banner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, CreditCard, ExternalLink, Info, ShieldCheck } from 'lucide-react';

interface InvoiceItemRow {
    id: number;
    source_type: string;
    description: string;
    quantity: string;
    unit_amount: string;
    line_total: string;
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
    items: InvoiceItemRow[];
    payments: PaymentAttemptRow[];
}

function badgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    if (status === 'PAID') return 'default';
    if (status === 'FAILED' || status === 'EXPIRED' || status === 'CANCELLED') return 'destructive';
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

    const handlePay = () => {
        payForm.post(`/billing/invoices/${invoice.id}/payments`);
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
                        <CardTitle className="text-base">Riwayat Payment Attempt</CardTitle>
                        <CardDescription>Daftar seluruh permintaan pembayaran DOKU Checkout yang tercatat untuk invoice ini.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {invoice.payments.length === 0 ? (
                            <p className="text-muted-foreground text-sm">Belum ada payment attempt untuk invoice ini.</p>
                        ) : (
                            <div className="grid gap-3">
                                {invoice.payments.map((p) => (
                                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 text-sm">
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

                                        {p.status === 'PENDING' && p.payment_url && (
                                            <Button size="sm" variant="outline" asChild>
                                                <a href={p.payment_url} target="_blank" rel="noreferrer">
                                                    Buka DOKU Checkout <ExternalLink className="ml-2 h-3.5 w-3.5" />
                                                </a>
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
