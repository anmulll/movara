import { FlashBanner } from '@/components/flash-banner';
import { EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, Clock, CreditCard, FileText, Receipt, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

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
    const [search, setSearch] = useState('');

    const applyFilter = (status: string) => {
        router.get('/billing/invoices', status ? { status } : {}, { preserveState: true, replace: true });
    };

    const filteredInvoices = useMemo(() => {
        const q = search.trim().toLowerCase();
        return invoices.filter(
            (i) =>
                !q ||
                i.invoice_number.toLowerCase().includes(q) ||
                (i.booking_code ?? '').toLowerCase().includes(q) ||
                i.branch_name.toLowerCase().includes(q),
        );
    }, [invoices, search]);

    const paidCount = invoices.filter((i) => i.status === 'PAID').length;
    const unpaidCount = invoices.filter((i) => i.status === 'UNPAID').length;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Pembayaran & Invoice" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Pembayaran & Invoice"
                    description="Kelola invoice, pantau status payment attempt DOKU Checkout, dan riwayat pembayaran sesuai hak akses Anda."
                    actions={
                        <div className="border-border inline-flex flex-wrap rounded-lg border p-0.5">
                            <Button size="sm" variant={statusFilter === '' ? 'secondary' : 'ghost'} onClick={() => applyFilter('')}>
                                Semua
                            </Button>
                            {availableStatuses.map((status) => (
                                <Button
                                    key={status}
                                    size="sm"
                                    variant={statusFilter === status ? 'secondary' : 'ghost'}
                                    onClick={() => applyFilter(status)}
                                >
                                    {status}
                                </Button>
                            ))}
                        </div>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Invoice" value={invoices.length} icon={Receipt} />
                    <StatCard label="Lunas (PAID)" value={paidCount} icon={CheckCircle2} />
                    <StatCard label="Menunggu Pembayaran" value={unpaidCount} icon={Clock} />
                </div>

                <div className="relative max-w-sm">
                    <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Cari nomor invoice atau booking..."
                        className="pl-9"
                    />
                </div>

                {filteredInvoices.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={CreditCard}
                            title="Belum ada invoice"
                            description={
                                statusFilter
                                    ? `Tidak ada invoice dengan status ${statusFilter}.`
                                    : 'Invoice akan muncul setelah dibuat dari transaksi reservasi.'
                            }
                        />
                    </Card>
                ) : (
                    <div className="grid gap-3">
                        {filteredInvoices.map((inv) => (
                            <Card key={inv.id} className="interactive-card">
                                <CardHeader className="pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-base">{inv.invoice_number}</CardTitle>
                                            <StatusBadge status={inv.status} />
                                        </div>
                                        <div className="font-semibold tabular-nums">{formatMoney(inv.total_amount, inv.currency)}</div>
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
            </PageShell>
        </AppLayout>
    );
}
