import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { AlertTriangle } from 'lucide-react';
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
    { title: 'Business Intelligence', href: '/bi' },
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
            <Head title="Business Intelligence" />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h1 className="text-xl font-semibold">Business Intelligence Dashboard</h1>
                        <p className="text-muted-foreground text-sm">
                            Cakupan akses Anda: <Badge variant="outline">{dashboard.scope}</Badge>
                        </p>
                    </div>
                </div>

                {!dashboard.data_available && (
                    <Alert>
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                            Data operasional dari modul Fleet, Rental, Billing, Customer, dan Maintenance belum terhubung (<code>D-21</code>).
                            Angka selain Reservasi masih nol dan tidak mewakili kondisi produksi aktual.
                        </AlertDescription>
                    </Alert>
                )}

                <form onSubmit={apply} className="flex flex-wrap items-end gap-3 rounded-lg border p-3">
                    <div>
                        <Label htmlFor="start">Dari Tanggal</Label>
                        <Input id="start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
                    </div>
                    <div>
                        <Label htmlFor="end">Sampai Tanggal</Label>
                        <Input id="end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
                    </div>
                    <div>
                        <Label>Cabang</Label>
                        <Select value={branchId} onValueChange={setBranchId}>
                            <SelectTrigger className="w-48">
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
                    <Button type="submit">Terapkan Filter</Button>
                </form>

                <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Reservasi (Data Aktual)</CardTitle>
                            <CardDescription>
                                Periode {dashboard.period.start} s/d {dashboard.period.end}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid grid-cols-2 gap-2 text-sm">
                            <div>Total Booking: <strong>{dashboard.reservations.total}</strong></div>
                            <div>Confirmed: <strong>{dashboard.reservations.confirmed}</strong></div>
                            <div>Cancelled: <strong>{dashboard.reservations.cancelled}</strong></div>
                            <div>Completion Rate: <strong>{dashboard.reservations.completion_rate_pct}%</strong></div>
                        </CardContent>
                    </Card>

                    {dashboard.revenue && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Revenue Dashboard</CardTitle>
                                <CardDescription>Pertumbuhan terhadap periode sebelumnya</CardDescription>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-2 text-sm">
                                <div>Total Revenue: <strong>IDR {dashboard.revenue.total.toLocaleString()}</strong></div>
                                <div>Growth: <strong>{dashboard.revenue.growth_pct !== null ? `${dashboard.revenue.growth_pct}%` : 'N/A'}</strong></div>
                            </CardContent>
                        </Card>
                    )}

                    {dashboard.fleet && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Fleet Dashboard</CardTitle>
                                <CardDescription>Status armada &amp; utilization rate</CardDescription>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-2 text-sm">
                                <div>Total Armada: <strong>{dashboard.fleet.total}</strong></div>
                                <div>Utilization: <strong>{dashboard.fleet.utilization_rate_pct}%</strong></div>
                                <div>Tersedia: <strong>{dashboard.fleet.available}</strong></div>
                                <div>Disewa / Maint: <strong>{dashboard.fleet.rented} / {dashboard.fleet.maintenance}</strong></div>
                            </CardContent>
                        </Card>
                    )}

                    {dashboard.customer && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Customer Dashboard</CardTitle>
                                <CardDescription>Pelanggan aktif, baru, repeat &amp; retensi</CardDescription>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-2 text-sm">
                                <div>Total Customer: <strong>{dashboard.customer.total}</strong></div>
                                <div>Retention Rate: <strong>{dashboard.customer.retention_rate_pct}%</strong></div>
                                <div>Aktif / Baru: <strong>{dashboard.customer.active} / {dashboard.customer.new}</strong></div>
                                <div>Repeat: <strong>{dashboard.customer.repeat}</strong></div>
                            </CardContent>
                        </Card>
                    )}

                    {dashboard.maintenance && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Maintenance Dashboard</CardTitle>
                                <CardDescription>Frekuensi, biaya, rasio biaya, &amp; downtime</CardDescription>
                            </CardHeader>
                            <CardContent className="grid grid-cols-2 gap-2 text-sm">
                                <div>Jumlah Work Order: <strong>{dashboard.maintenance.count}</strong></div>
                                <div>Total Biaya: <strong>IDR {dashboard.maintenance.total_cost.toLocaleString()}</strong></div>
                                <div>Cost Ratio: <strong>{dashboard.maintenance.cost_ratio_pct !== null ? `${dashboard.maintenance.cost_ratio_pct}%` : 'N/A'}</strong></div>
                                <div>Downtime: <strong>{dashboard.maintenance.downtime_hours} jam</strong></div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
