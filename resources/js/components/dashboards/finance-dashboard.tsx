import { DataTableShell, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Link } from '@inertiajs/react';
import { BarChart3, Calculator, CheckCircle2, Clock, CreditCard, RotateCcw } from 'lucide-react';

export interface FinanceDashboardData {
    kpis: {
        paid_total: number;
        unpaid_total: number;
        unpaid_count: number;
        pending_payments_count: number;
        pending_refunds_count: number;
    };
    unpaid_invoices: {
        id: number;
        invoice_number: string;
        booking_code: string | null;
        branch_name: string;
        total_amount: string;
        currency: string;
        due_at: string | null;
    }[];
}

export function FinanceDashboard({ userName, data }: { userName: string; data: FinanceDashboardData }) {
    return (
        <PageShell>
            <PageHeader
                title="Keuangan & Billing"
                description={`Halo ${userName} — pantau arus kas, tagihan belum dibayar, rekonsiliasi DOKU, dan antrean refund.`}
                actions={
                    <>
                        <Button asChild size="sm" variant="outline">
                            <Link href="/pricing">
                                <Calculator className="size-4" />
                                Dynamic Pricing
                            </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline">
                            <Link href="/bi">
                                <BarChart3 className="size-4" />
                                Laporan BI Finansial
                            </Link>
                        </Button>
                        <Button asChild size="sm">
                            <Link href="/billing/invoices">
                                <CreditCard className="size-4" />
                                Semua Invoice
                            </Link>
                        </Button>
                    </>
                }
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    label="Pendapatan Terverifikasi"
                    value={`IDR ${data.kpis.paid_total.toLocaleString('id-ID')}`}
                    icon={CheckCircle2}
                    note="Total invoice berstatus PAID"
                />
                <StatCard
                    label="Piutang Belum Dibayar"
                    value={`IDR ${data.kpis.unpaid_total.toLocaleString('id-ID')}`}
                    icon={Clock}
                    note={`${data.kpis.unpaid_count} invoice UNPAID`}
                />
                <StatCard
                    label="Payment Pending Reconcile"
                    value={data.kpis.pending_payments_count}
                    icon={CreditCard}
                    note="Attempt DOKU menunggu verifikasi"
                />
                <StatCard
                    label="Antrean Refund"
                    value={data.kpis.pending_refunds_count}
                    icon={RotateCcw}
                    note="Permintaan refund menunggu proses"
                />
            </div>

            {data.unpaid_invoices.length === 0 ? (
                <Card>
                    <CardContent className="text-muted-foreground py-10 text-center text-sm">
                        Seluruh tagihan pada cakupan cabang Anda telah lunas.
                    </CardContent>
                </Card>
            ) : (
                <DataTableShell
                    title="Tagihan Menunggu Pembayaran / Rekonsiliasi"
                    description="Buka detail invoice untuk melakukan rekonsiliasi pembayaran atau meninjau attempt DOKU."
                >
                    <table className="w-full min-w-[680px] border-collapse text-sm">
                        <thead>
                            <tr className="bg-muted/45 border-b text-left text-xs font-medium text-muted-foreground">
                                <th className="px-4 py-3">No. Invoice</th>
                                <th className="px-4 py-3">Booking &amp; Cabang</th>
                                <th className="px-4 py-3">Jatuh Tempo</th>
                                <th className="px-4 py-3">Nominal</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {data.unpaid_invoices.map((inv) => (
                                <tr key={inv.id} className="hover:bg-muted/40 transition-colors">
                                    <td className="px-4 py-3 font-mono text-xs font-semibold">{inv.invoice_number}</td>
                                    <td className="px-4 py-3">
                                        <div>{inv.booking_code ?? '-'}</div>
                                        <div className="text-muted-foreground text-xs">{inv.branch_name}</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs">{inv.due_at ?? '-'}</td>
                                    <td className="px-4 py-3 font-medium">
                                        {inv.currency} {Number(inv.total_amount).toLocaleString('id-ID')}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status="UNPAID" />
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <Button asChild size="sm" variant="outline">
                                            <Link href={`/billing/invoices/${inv.id}`}>Buka Invoice</Link>
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </DataTableShell>
            )}
        </PageShell>
    );
}
