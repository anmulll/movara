import { FlashBanner } from '@/components/flash-banner';
import { EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, Clock, CreditCard, Download, FileText, Receipt, Search } from 'lucide-react';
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

const STATUS_FILTER_LABELS: Record<string, string> = {
    UNPAID: 'Belum Dibayar',
    PAID: 'Lunas',
    FAILED: 'Gagal',
    EXPIRED: 'Kedaluwarsa',
    CANCELLED: 'Dibatalkan',
    REFUNDED: 'Dikembalikan',
    PARTIALLY_REFUNDED: 'Sebagian Dikembalikan',
};

function formatStatusLabel(status: string): string {
    return STATUS_FILTER_LABELS[status] ?? status;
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
                    title="Pembayaran & Tagihan"
                    description="Kelola tagihan sewa, pantau status pembayaran DOKU Checkout, dan lihat riwayat transaksi."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="border-border bg-muted/40 inline-flex flex-wrap gap-1 rounded-xl border p-1">
                                <Button
                                    size="sm"
                                    className="rounded-lg"
                                    variant={statusFilter === '' ? 'default' : 'ghost'}
                                    onClick={() => applyFilter('')}
                                >
                                    Semua
                                </Button>
                                {availableStatuses.map((status) => (
                                    <Button
                                        key={status}
                                        size="sm"
                                        className="rounded-lg"
                                        variant={statusFilter === status ? 'default' : 'ghost'}
                                        onClick={() => applyFilter(status)}
                                    >
                                        {formatStatusLabel(status)}
                                    </Button>
                                ))}
                            </div>
                            <Button size="sm" variant="outline" className="rounded-xl" asChild>
                                <a href={`/billing/invoices/export${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''}`}>
                                    <Download className="size-4" />
                                    Ekspor CSV
                                </a>
                            </Button>
                        </div>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Tagihan" value={invoices.length} icon={Receipt} />
                    <StatCard label="Lunas" value={paidCount} icon={CheckCircle2} />
                    <StatCard label="Menunggu Pembayaran" value={unpaidCount} icon={Clock} />
                </div>

                <div className="relative max-w-sm">
                    <Search className="text-muted-foreground pointer-events-none absolute top-3 left-3 size-4" />
                    <Input
                        aria-label="Cari nomor tagihan, kode pesanan, atau cabang"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Cari nomor tagihan, kode pesanan, atau cabang..."
                        className="h-10 rounded-xl pl-9"
                    />
                </div>

                {filteredInvoices.length === 0 ? (
                    <Card className="rounded-2xl">
                        <EmptyState
                            icon={CreditCard}
                            title="Belum ada tagihan"
                            description={
                                statusFilter
                                    ? `Tidak ada tagihan dengan status ${formatStatusLabel(statusFilter)}.`
                                    : 'Tagihan akan muncul setelah dibuat dari transaksi pemesanan.'
                            }
                        />
                    </Card>
                ) : (
                    <div className="grid gap-3">
                        {filteredInvoices.map((inv) => (
                            <Card key={inv.id} className="interactive-card rounded-2xl">
                                <CardHeader className="pb-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <CardTitle className="font-mono text-base">{inv.invoice_number}</CardTitle>
                                            <StatusBadge status={inv.status} />
                                        </div>
                                        <div className="text-base font-semibold tabular-nums">{formatMoney(inv.total_amount, inv.currency)}</div>
                                    </div>
                                    <CardDescription>
                                        {inv.branch_name}
                                        {inv.booking_code ? ` • Pesanan ${inv.booking_code}` : ''}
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
                                                <strong>Batas Bayar:</strong> {inv.due_at}
                                            </span>
                                        )}
                                        {inv.paid_at && (
                                            <span>
                                                <strong>Dibayar:</strong> {inv.paid_at}
                                            </span>
                                        )}
                                        {inv.latest_payment && (
                                            <span>
                                                <strong>Transaksi Terakhir:</strong> {inv.latest_payment.merchant_order_id} (
                                                {formatStatusLabel(inv.latest_payment.status)})
                                            </span>
                                        )}
                                    </div>

                                    <Button size="sm" className="rounded-xl" variant={inv.can_pay ? 'default' : 'outline'} asChild>
                                        <Link href={`/billing/invoices/${inv.id}`}>
                                            <FileText className="mr-1.5 h-4 w-4" />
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
