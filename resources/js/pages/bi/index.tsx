import { DonutChart, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatScopeLabel } from '@/lib/labels';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { AlertTriangle, BarChart3, CalendarCheck, Car, Download, TrendingUp, Users } from 'lucide-react';
import { useState } from 'react';

interface BranchItem {
    id: number;
    code: string;
    name: string;
}

interface BiDashboardData {
    scope: string;
    data_available: boolean;
    period: { start: string; end: string };
    reservations: {
        total: number;
        confirmed: number;
        cancelled: number;
        completion_rate_pct: number;
        quoted_total: number;
    };
    revenue: {
        total: number;
        previous_total: number;
        growth_pct: number | null;
        by_branch: { branch_id: number; branch_name: string; amount: number }[];
    } | null;
    fleet: {
        total: number;
        available: number;
        rented: number;
        maintenance: number;
        inactive: number;
        utilization_rate_pct: number;
    } | null;
    customer: {
        total: number;
        active: number;
        new: number;
        repeat: number;
        retention_rate_pct: number;
    } | null;
    maintenance: {
        count: number;
        total_cost: number;
        downtime_hours: number;
        cost_ratio_pct: number | null;
    } | null;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Laporan Bisnis', href: '/bi' },
];

export default function BiIndex({
    dashboard,
    branches,
    filters,
}: {
    dashboard: BiDashboardData;
    branches: BranchItem[];
    filters: { start: string; end: string; branch_id: string };
}) {
    const [start, setStart] = useState(filters.start);
    const [end, setEnd] = useState(filters.end);
    const [branchId, setBranchId] = useState(filters.branch_id || 'all');

    const apply = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/bi',
            { start, end, branch_id: branchId === 'all' ? '' : branchId },
            { preserveState: true, replace: true }
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Laporan Bisnis" />
            <PageShell>
                <PageHeader
                    title="Laporan Bisnis & Performa"
                    description="Ringkasan performa pemesanan, pendapatan, pemakaian armada, pelanggan, dan perawatan."
                    badge={<StatusBadge status="info" label={`Cakupan: ${formatScopeLabel(dashboard.scope)}`} />}
                />

                {!dashboard.data_available && (
                    <Alert className="rounded-2xl">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                            Sebagian data operasional cabang belum terhubung sepenuhnya. Angka selain pemesanan masih bernilai nol pada periode ini.
                        </AlertDescription>
                    </Alert>
                )}

                <form onSubmit={apply} className="bg-card flex flex-wrap items-end gap-3 rounded-2xl border p-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="start">Dari Tanggal</Label>
                        <Input id="start" type="date" className="h-10 rounded-xl" value={start} onChange={(e) => setStart(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="end">Sampai Tanggal</Label>
                        <Input id="end" type="date" className="h-10 rounded-xl" value={end} onChange={(e) => setEnd(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                        <Label>Cabang</Label>
                        <Select value={branchId} onValueChange={setBranchId}>
                            <SelectTrigger className="h-10 w-52 rounded-xl">
                                <SelectValue placeholder="Semua Cabang" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Cabang</SelectItem>
                                {branches.map((b) => (
                                    <SelectItem key={b.id} value={String(b.id)}>
                                        {b.code} — {b.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <Button type="submit" className="h-10 rounded-xl">
                        Terapkan Filter
                    </Button>
                    <Button type="button" variant="outline" className="h-10 rounded-xl" asChild>
                        <a
                            href={`/bi/export?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}${
                                branchId !== 'all' ? `&branch_id=${encodeURIComponent(branchId)}` : ''
                            }`}
                        >
                            <Download className="size-4" />
                            Ekspor CSV
                        </a>
                    </Button>
                </form>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        label="Tingkat Pesanan Selesai"
                        value={`${dashboard.reservations.completion_rate_pct}%`}
                        icon={CalendarCheck}
                        note={`${dashboard.reservations.confirmed} dari ${dashboard.reservations.total} pesanan`}
                    />
                    <StatCard
                        label="Total Pendapatan"
                        value={dashboard.revenue ? `Rp ${dashboard.revenue.total.toLocaleString('id-ID')}` : '—'}
                        icon={TrendingUp}
                        note={
                            dashboard.revenue?.growth_pct !== null && dashboard.revenue?.growth_pct !== undefined
                                ? `Tumbuh ${dashboard.revenue.growth_pct}%`
                                : 'Periode berjalan'
                        }
                    />
                    <StatCard
                        label="Pemakaian Armada"
                        value={dashboard.fleet ? `${dashboard.fleet.utilization_rate_pct}%` : '—'}
                        icon={Car}
                        note={dashboard.fleet ? `${dashboard.fleet.total} total unit` : 'Cakupan terbatas'}
                    />
                    <StatCard
                        label="Retensi Pelanggan"
                        value={dashboard.customer ? `${dashboard.customer.retention_rate_pct}%` : '—'}
                        icon={Users}
                        note={dashboard.customer ? `${dashboard.customer.repeat} pelanggan berulang` : 'Cakupan terbatas'}
                    />
                </div>

                {dashboard.fleet && (
                    <div className="grid gap-4 lg:grid-cols-2">
                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <BarChart3 className="size-4" />
                                    Distribusi Status Armada
                                </CardTitle>
                                <CardDescription>Arahkan kursor pada grafik atau legenda untuk melihat proporsi unit.</CardDescription>
                            </CardHeader>
                            <CardContent className="py-4">
                                <DonutChart
                                    centerLabel="Total Unit"
                                    segments={[
                                        { label: 'Disewa', value: dashboard.fleet.rented, color: 'var(--chart-1)' },
                                        { label: 'Tersedia', value: dashboard.fleet.available, color: 'var(--chart-2)' },
                                        { label: 'Dalam Perawatan', value: dashboard.fleet.maintenance, color: 'var(--chart-3)' },
                                    ]}
                                />
                            </CardContent>
                        </Card>

                        {dashboard.revenue && (
                            <Card className="rounded-2xl">
                                <CardHeader>
                                    <CardTitle className="text-base">Pendapatan per Cabang</CardTitle>
                                    <CardDescription>Kontribusi pendapatan terverifikasi pada periode terpilih.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {dashboard.revenue.by_branch.length === 0 ? (
                                        <p className="text-muted-foreground py-8 text-center text-sm">Belum ada pendapatan tercatat pada periode ini.</p>
                                    ) : (
                                        (() => {
                                            const maxAmt = Math.max(1, ...dashboard.revenue.by_branch.map((b) => b.amount));
                                            return dashboard.revenue.by_branch.map((b) => (
                                                <div key={b.branch_id} className="space-y-1.5">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="font-medium">{b.branch_name}</span>
                                                        <span className="font-semibold tabular-nums">Rp {b.amount.toLocaleString('id-ID')}</span>
                                                    </div>
                                                    <div className="bg-muted h-2.5 w-full overflow-hidden rounded-full">
                                                        <div
                                                            className="h-full rounded-full transition-all duration-500"
                                                            style={{
                                                                width: `${Math.max(4, (b.amount / maxAmt) * 100)}%`,
                                                                backgroundColor: 'var(--chart-1)',
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            ));
                                        })()
                                    )}
                                </CardContent>
                            </Card>
                        )}
                    </div>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                    <Card className="rounded-2xl">
                        <CardHeader>
                            <CardTitle className="text-base">Ringkasan Pemesanan</CardTitle>
                            <CardDescription>
                                Periode {dashboard.period.start} s/d {dashboard.period.end}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                            <div>Total Pesanan: <strong>{dashboard.reservations.total}</strong></div>
                            <div>Terkonfirmasi: <strong>{dashboard.reservations.confirmed}</strong></div>
                            <div>Dibatalkan: <strong>{dashboard.reservations.cancelled}</strong></div>
                            <div>Tingkat Selesai: <strong>{dashboard.reservations.completion_rate_pct}%</strong></div>
                        </CardContent>
                    </Card>

                    {dashboard.revenue && (
                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="text-base">Ringkasan Pendapatan</CardTitle>
                                <CardDescription>Perbandingan terhadap periode sebelumnya</CardDescription>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                                <div>Total Pendapatan: <strong>Rp {dashboard.revenue.total.toLocaleString('id-ID')}</strong></div>
                                <div>Pertumbuhan: <strong>{dashboard.revenue.growth_pct !== null ? `${dashboard.revenue.growth_pct}%` : '—'}</strong></div>
                            </CardContent>
                        </Card>
                    )}

                    {dashboard.fleet && (
                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="text-base">Ringkasan Armada</CardTitle>
                                <CardDescription>Status unit &amp; tingkat pemakaian</CardDescription>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                                <div>Total Armada: <strong>{dashboard.fleet.total}</strong></div>
                                <div>Pemakaian: <strong>{dashboard.fleet.utilization_rate_pct}%</strong></div>
                                <div>Tersedia: <strong>{dashboard.fleet.available}</strong></div>
                                <div>Disewa / Servis: <strong>{dashboard.fleet.rented} / {dashboard.fleet.maintenance}</strong></div>
                            </CardContent>
                        </Card>
                    )}

                    {dashboard.customer && (
                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="text-base">Ringkasan Pelanggan</CardTitle>
                                <CardDescription>Pelanggan aktif, baru, berulang &amp; retensi</CardDescription>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                                <div>Total Pelanggan: <strong>{dashboard.customer.total}</strong></div>
                                <div>Tingkat Retensi: <strong>{dashboard.customer.retention_rate_pct}%</strong></div>
                                <div>Aktif / Baru: <strong>{dashboard.customer.active} / {dashboard.customer.new}</strong></div>
                                <div>Berulang: <strong>{dashboard.customer.repeat}</strong></div>
                            </CardContent>
                        </Card>
                    )}

                    {dashboard.maintenance && (
                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="text-base">Ringkasan Perawatan</CardTitle>
                                <CardDescription>Frekuensi servis, biaya, rasio biaya, &amp; waktu nonaktif</CardDescription>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-2 text-sm tabular-nums">
                                <div>Jumlah Tugas Servis: <strong>{dashboard.maintenance.count}</strong></div>
                                <div>Total Biaya: <strong>Rp {dashboard.maintenance.total_cost.toLocaleString('id-ID')}</strong></div>
                                <div>Rasio Biaya: <strong>{dashboard.maintenance.cost_ratio_pct !== null ? `${dashboard.maintenance.cost_ratio_pct}%` : '—'}</strong></div>
                                <div>Waktu Nonaktif: <strong>{dashboard.maintenance.downtime_hours} jam</strong></div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </PageShell>
        </AppLayout>
    );
}
