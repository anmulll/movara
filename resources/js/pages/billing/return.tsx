import { PageHeader, PageShell, StatusBadge } from '@/components/studio-ui';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, Clock, RefreshCw } from 'lucide-react';

interface ReturnInvoiceSummary {
    id: number;
    invoice_number: string;
    booking_code: string | null;
    total_amount: string;
    currency: string;
    status: string;
    paid_at: string | null;
}

interface ReturnPaymentSummary {
    merchant_order_id: string;
    status: string;
    provider_reference: string | null;
    verified_at: string | null;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Pembayaran & Invoice', href: '/billing/invoices' },
    { title: 'Status Pembayaran', href: '/billing/payments/return' },
];

export default function BillingReturn({
    invoice,
    payment,
}: {
    invoice: ReturnInvoiceSummary | null;
    payment: ReturnPaymentSummary | null;
}) {
    const isPaid = invoice?.status === 'PAID' || payment?.status === 'PAID';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Status Pembayaran" />
            <PageShell className="max-w-2xl">
                <PageHeader
                    title="Status Pembayaran"
                    description="Verifikasi status transaksi pembayaran Anda secara real-time."
                />
                <Card className="metric-card-surface">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            {isPaid ? (
                                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                            ) : (
                                <Clock className="h-6 w-6 text-amber-600" />
                            )}
                            <CardTitle>
                                {isPaid ? 'Pembayaran Telah Terverifikasi' : 'Menunggu Verifikasi Server Pembayaran'}
                            </CardTitle>
                        </div>
                        <CardDescription>
                            Halaman ini menampilkan status aktual yang tercatat di backend MOVARA.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <Alert>
                            <AlertTitle>Catatan Keamanan Verifikasi</AlertTitle>
                            <AlertDescription>
                                Pengalihan kembali dari halaman checkout tidak langsung mengubah status transaksi menjadi <strong>PAID</strong>.
                                Status akhir hanya ditetapkan setelah backend menerima dan memverifikasi notifikasi server-to-server dari DOKU.
                            </AlertDescription>
                        </Alert>

                        {invoice && (
                            <div className="bg-muted/20 space-y-2 rounded-xl border p-4 text-sm tabular-nums">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Invoice</span>
                                    <span className="font-medium">{invoice.invoice_number}</span>
                                </div>
                                {invoice.booking_code && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Kode Booking</span>
                                        <span>{invoice.booking_code}</span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Status Invoice</span>
                                    <StatusBadge status={invoice.status} />
                                </div>
                                {payment && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Order Attempt</span>
                                        <span>
                                            {payment.merchant_order_id} ({payment.status})
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                            <Button variant="outline" onClick={() => router.reload()}>
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Muat Ulang Status
                            </Button>
                            {invoice ? (
                                <Button asChild>
                                    <Link href={`/billing/invoices/${invoice.id}`}>Kembali ke Detail Invoice</Link>
                                </Button>
                            ) : (
                                <Button asChild>
                                    <Link href="/billing/invoices">Daftar Invoice</Link>
                                </Button>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </PageShell>
        </AppLayout>
    );
}
