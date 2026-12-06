import { DataTableShell, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Link } from '@inertiajs/react';
import { BarChart3, Calculator, CheckCircle2, Clock, CreditCard, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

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
    const [search, setSearch] = useState('');
    const totalBilled = data.kpis.paid_total + data.kpis.unpaid_total;
    const collectionPct = totalBilled > 0 ? Math.round((data.kpis.paid_total / totalBilled) * 100) : 100;

    const filteredInvoices = useMemo(() => {
        const q = search.trim().toLowerCase();
        return data.unpaid_invoices.filter(
            (inv) =>
                !q ||
                inv.invoice_number.toLowerCase().includes(q) ||
                (inv.booking_code ?? '').toLowerCase().includes(q) ||
                inv.branch_name.toLowerCase().includes(q),
        );
    }, [data.unpaid_invoices, search]);

    return (
        <PageShell>
            <PageHeader
                title="Keuangan & Tagihan"
                description={`Halo ${userName} — pantau arus kas, rasio penagihan, pencocokan pembayaran, dan pengembalian dana.`}
                actions={
                    <>
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                            <Link href="/pricing">
                                <Calculator className="size-4" />
                                Tarif Otomatis
                            </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                            <Link href="/bi">
                                <BarChart3 className="size-4" />
                                Laporan Keuangan
                            </Link>
                        </Button>
                        <Button asChild size="sm" className="rounded-xl">
                            <Link href="/billing/invoices">
                                <CreditCard className="size-4" />
                                Semua Tagihan
                            </Link>
                        </Button>
                    </>
                }
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    label="Pendapatan Terverifikasi"
                    value={`Rp ${data.kpis.paid_total.toLocaleString('id-ID')}`}
                    icon={CheckCircle2}
                    note="Total tagihan berstatus lunas"
                />
                <StatCard
                    label="Piutang Belum Dibayar"
                    value={`Rp ${data.kpis.unpaid_total.toLocaleString('id-ID')}`}
                    icon={Clock}
                    note={`${data.kpis.unpaid_count} tagihan belum dibayar`}
                />
                <StatCard
                    label="Menunggu Pencocokan"
                    value={data.kpis.pending_payments_count}
                    icon={CreditCard}
                    note="Pembayaran online menunggu verifikasi"
                />
                <StatCard
                    label="Antrean Pengembalian Dana"
                    value={data.kpis.pending_refunds_count}
                    icon={RotateCcw}
                    note="Permintaan pengembalian dana menunggu proses"
                />
            </div>

            <Card className="metric-card-surface rounded-2xl">
                <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                        <div>
                            <CardTitle className="text-base">Rasio Penagihan</CardTitle>
                            <CardDescription className="text-xs">Perbandingan total tagihan lunas terhadap seluruh tagihan aktif.</CardDescription>
                        </div>
                        <span className="text-xl font-semibold tabular-nums">{collectionPct}%</span>
                    </div>
                </CardHeader>
                <CardContent className="space-y-2">
                    <div className="bg-muted h-3 w-full overflow-hidden rounded-full">
                        <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${collectionPct}%`, backgroundColor: 'var(--chart-1)' }}
                        />
                    </div>
                    <div className="text-muted-foreground flex justify-between text-xs tabular-nums">
                        <span>Lunas: Rp {data.kpis.paid_total.toLocaleString('id-ID')}</span>
                        <span>Belum Dibayar: Rp {data.kpis.unpaid_total.toLocaleString('id-ID')}</span>
                    </div>
                </CardContent>
            </Card>

            {data.unpaid_invoices.length === 0 ? (
                <Card className="rounded-2xl">
                    <CardContent className="text-muted-foreground py-10 text-center text-sm">
                        Seluruh tagihan pada cakupan cabang Anda telah lunas.
                    </CardContent>
                </Card>
            ) : (
                <DataTableShell
                    title="Tagihan Menunggu Pembayaran / Pencocokan"
                    description="Buka detail tagihan untuk mencocokkan pembayaran atau memeriksa transaksi online."
                    actions={
                        <div className="relative w-full sm:w-64">
                            <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-3 size-4" />
                            <Input
                                aria-label="Cari nomor tagihan, kode pesanan, atau cabang"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari nomor tagihan atau pesanan..."
                                className="h-9 rounded-xl pl-9 text-xs"
                            />
                        </div>
                    }
                >
                    <table className="w-full min-w-[680px] border-collapse text-sm">
                        <thead>
                            <tr className="bg-muted/45 border-b text-left text-xs font-medium text-muted-foreground">
                                <th className="px-4 py-3">No. Tagihan</th>
                                <th className="px-4 py-3">Pesanan &amp; Cabang</th>
                                <th className="px-4 py-3">Jatuh Tempo</th>
                                <th className="px-4 py-3">Nominal</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {filteredInvoices.map((inv) => (
                                <tr key={inv.id} className="hover:bg-muted/40 transition-colors">
                                    <td className="px-4 py-3 font-mono text-xs font-semibold">{inv.invoice_number}</td>
                                    <td className="px-4 py-3">
                                        <div>{inv.booking_code ?? '-'}</div>
                                        <div className="text-muted-foreground text-xs">{inv.branch_name}</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs">{inv.due_at ?? '-'}</td>
                                    <td className="px-4 py-3 font-medium tabular-nums">
                                        {inv.currency === 'IDR' ? 'Rp' : inv.currency} {Number(inv.total_amount).toLocaleString('id-ID')}
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status="UNPAID" />
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                                            <Link href={`/billing/invoices/${inv.id}`}>Buka Tagihan</Link>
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
