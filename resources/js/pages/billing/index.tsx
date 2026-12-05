import { FlashBanner } from '@/components/flash-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { CreditCard, FileText } from 'lucide-react';

interface LatestPaymentSummary {
    merchant_order_id: string;
    status: string;
    provider_reference: string | null;
    verified_at: string | null;
}

interface InvoiceListItem {
    id: number;
    invoice_number: string;
    reservation_id: number | null;
    booking_code: string | null;
    branch_name: string;
    total_amount: string;
    currency: string;
    status: string;
    issued_at: string | null;
    due_at: string | null;
    paid_at: string | null;
    can_pay: boolean;
    latest_payment: LatestPaymentSummary | null;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Pembayaran & Invoice', href: '/billing/invoices' },
];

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

export default function BillingIndex({
    invoices,
    statusFilter,
    availableStatuses,
}: {
    invoices: InvoiceListItem[];
    statusFilter: string;
    availableStatuses: string[];
}) {
    const applyFilter = (status: string) => {
        router.get('/billing/invoices', status ? { status } : {}, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Pembayaran & Invoice" />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <FlashBanner />

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold">Pembayaran & Invoice</h1>
                        <p className="text-muted-foreground text-sm">
                            Kelola invoice, pantau status payment attempt DOKU Checkout, dan riwayat pembayaran sesuai hak akses Anda.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant={statusFilter === '' ? 'default' : 'outline'} onClick={() => applyFilter('')}>
                        Semua
                    </Button>
                    {availableStatuses.map((status) => (
                        <Button
                            key={status}
                            size="sm"
                            variant={statusFilter === status ? 'default' : 'outline'}
                            onClick={() => applyFilter(status)}
                        >
                            {status}
                        </Button>
                    ))}
                </div>

                {invoices.length === 0 ? (
                    <Card>
                        <CardHeader className="items-center text-center">
                            <CreditCard className="text-muted-foreground mb-2 h-8 w-8" />
                            <CardTitle className="text-base">Belum ada invoice</CardTitle>
                            <CardDescription>
                                {statusFilter
                                    ? `Tidak ada invoice dengan status ${statusFilter}.`
                                    : 'Invoice akan muncul setelah dibuat dari transaksi reservasi.'}
                            </CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <div className="grid gap-3">
                        {invoices.map((inv) => (
                            <Card key={inv.id}>
                                <CardHeader className="pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-base">{inv.invoice_number}</CardTitle>
                                            <Badge variant={badgeVariant(inv.status)}>{inv.status}</Badge>
                                        </div>
                                        <div className="font-semibold">{formatMoney(inv.total_amount, inv.currency)}</div>
                                    </div>
                                    <CardDescription>
                                        {inv.branch_name}
                                        {inv.booking_code ? ` • Booking: ${inv.booking_code}` : ''}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="flex flex-wrap items-center justify-between gap-3 text-sm">
                                    <div className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-1 text-xs">
                                        {inv.issued_at && (
                                            <span>
                                                <strong>Terbit:</strong> {inv.issued_at}
                                            </span>
                                        )}
                                        {inv.due_at && inv.status === 'UNPAID' && (
                                            <span>
                                                <strong>Jatuh Tempo:</strong> {inv.due_at}
                                            </span>
                                        )}
                                        {inv.paid_at && (
                                            <span>
                                                <strong>Dibayar:</strong> {inv.paid_at}
                                            </span>
                                        )}
                                        {inv.latest_payment && (
                                            <span>
                                                <strong>Attempt Terakhir:</strong> {inv.latest_payment.merchant_order_id} (
                                                {inv.latest_payment.status})
                                            </span>
                                        )}
                                    </div>

                                    <Button size="sm" variant={inv.can_pay ? 'default' : 'outline'} asChild>
                                        <Link href={`/billing/invoices/${inv.id}`}>
                                            <FileText className="mr-2 h-4 w-4" />
                                            {inv.can_pay ? 'Detail & Bayar' : 'Lihat Detail'}
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
