import { PageHeader, PageShell, StatCard } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from '@inertiajs/react';
import { Activity, BarChart3, CalendarCheck, Car, Compass, ShieldAlert, TrendingUp } from 'lucide-react';

export interface ExecutiveDashboardData {
    is_owner: boolean;
    pending_risk_count: number;
    pending_reschedule_count: number;
    high_predictions_count: number;
    bi: {
        scope: string;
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
        maintenance: {
            count: number;
            total_cost: number;
            downtime_hours: number;
            cost_ratio_pct: number | null;
        } | null;
    };
}

export function ExecutiveDashboard({ userName, data }: { userName: string; data: ExecutiveDashboardData }) {
    const revenueTotal = data.bi.revenue?.total ?? 0;
    const fleet = data.bi.fleet;
    const fleetTotal = fleet?.total || 1;
    const branches = data.bi.revenue?.by_branch ?? [];
    const maxBranchRevenue = Math.max(1, ...branches.map((b) => b.amount));
    const decisionCount = data.pending_risk_count + data.pending_reschedule_count + data.high_predictions_count;

    return (
        <PageShell>
            <PageHeader
                title={data.is_owner ? 'Executive Overview — MOVARA' : 'Manajemen Cabang'}
                description={`Halo ${userName} — ringkasan kinerja finansial, utilisasi armada, dan item yang memerlukan keputusan manajemen.`}
                actions={
                    <>
                        <Button asChild size="sm" variant="outline">
                            <Link href="/dss">
                                <Compass className="size-4" />
                                Decision Support (DSS)
                            </Link>
                        </Button>
                        <Button asChild size="sm">
                            <Link href="/bi">
                                <BarChart3 className="size-4" />
                                Buka BI Dashboard
                            </Link>
                        </Button>
                    </>
                }
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    label="Revenue Bulan Ini"
                    value={`IDR ${revenueTotal.toLocaleString('id-ID')}`}
                    icon={TrendingUp}
                    note={
                        data.bi.revenue?.growth_pct !== null && data.bi.revenue?.growth_pct !== undefined
                            ? `Pertumbuhan ${data.bi.revenue.growth_pct}% vs bulan lalu`
                            : 'Total invoice PAID periode berjalan'
                    }
                />
                <StatCard
                    label="Utilisasi Armada"
                    value={`${fleet?.utilization_rate_pct ?? 0}%`}
                    icon={Car}
                    note={`${fleet?.rented ?? 0} disewa • ${fleet?.available ?? 0} tersedia • ${fleet?.maintenance ?? 0} servis`}
                />
                <StatCard
                    label="Completion Rate Reservasi"
                    value={`${data.bi.reservations.completion_rate_pct}%`}
                    icon={CalendarCheck}
                    note={`${data.bi.reservations.confirmed} terkonfirmasi dari ${data.bi.reservations.total} booking`}
                />
                <StatCard
                    label="Perlu Keputusan"
                    value={decisionCount}
                    icon={ShieldAlert}
                    note={`${data.pending_risk_count} risk • ${data.pending_reschedule_count} reschedule • ${data.high_predictions_count} predictive`}
                />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Distribusi Status Armada</CardTitle>
                        <CardDescription>Komposisi unit aktif, tersedia, dan dalam pemeliharaan.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="bg-muted flex h-3 w-full overflow-hidden rounded-full">
                            <div
                                style={{ width: `${((fleet?.rented ?? 0) / fleetTotal) * 100}%`, backgroundColor: 'var(--chart-1)' }}
                                title="Disewa"
                            />
                            <div
                                style={{ width: `${((fleet?.available ?? 0) / fleetTotal) * 100}%`, backgroundColor: 'var(--chart-2)' }}
                                title="Tersedia"
                            />
                            <div
                                style={{ width: `${((fleet?.maintenance ?? 0) / fleetTotal) * 100}%`, backgroundColor: 'var(--chart-3)' }}
                                title="Maintenance"
                            />
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                            <div className="rounded-lg border p-2.5">
                                <div className="text-muted-foreground flex items-center gap-1.5">
                                    <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--chart-1)' }} />
                                    Disewa
                                </div>
                                <div className="mt-1 text-lg font-semibold">{fleet?.rented ?? 0}</div>
                            </div>
                            <div className="rounded-lg border p-2.5">
                                <div className="text-muted-foreground flex items-center gap-1.5">
                                    <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--chart-2)' }} />
                                    Tersedia
                                </div>
                                <div className="mt-1 text-lg font-semibold">{fleet?.available ?? 0}</div>
                            </div>
                            <div className="rounded-lg border p-2.5">
                                <div className="text-muted-foreground flex items-center gap-1.5">
                                    <span className="size-2 rounded-full" style={{ backgroundColor: 'var(--chart-3)' }} />
                                    Maintenance
                                </div>
                                <div className="mt-1 text-lg font-semibold">{fleet?.maintenance ?? 0}</div>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Pendapatan per Cabang</CardTitle>
                        <CardDescription>Kontribusi pendapatan terverifikasi bulan berjalan.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {branches.length === 0 ? (
                            <p className="text-muted-foreground py-6 text-center text-sm">Belum ada pendapatan tercatat bulan ini.</p>
                        ) : (
                            branches.map((b) => (
                                <div key={b.branch_id} className="space-y-1">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-medium">{b.branch_name}</span>
                                        <span className="text-muted-foreground">IDR {b.amount.toLocaleString('id-ID')}</span>
                                    </div>
                                    <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
                                        <div
                                            className="h-full rounded-full"
                                            style={{
                                                width: `${Math.max(4, (b.amount / maxBranchRevenue) * 100)}%`,
                                                backgroundColor: 'var(--chart-1)',
                                            }}
                                        />
                                    </div>
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                <Card className="metric-card-surface">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm">
                            <ShieldAlert className="size-4" />
                            Manual Review Risiko ({data.pending_risk_count})
                        </CardTitle>
                        <CardDescription className="text-xs">Tinjau transaksi HIGH / CRITICAL yang tertahan.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild size="sm" variant="outline" className="w-full">
                            <Link href="/risk">Buka Risk &amp; Fraud</Link>
                        </Button>
                    </CardContent>
                </Card>

                <Card className="metric-card-surface">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm">
                            <Activity className="size-4" />
                            Predictive Maintenance ({data.high_predictions_count})
                        </CardTitle>
                        <CardDescription className="text-xs">Jadwalkan servis preventif untuk unit berisiko tinggi.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild size="sm" variant="outline" className="w-full">
                            <Link href="/predictive-maintenance">Lihat Prediksi</Link>
                        </Button>
                    </CardContent>
                </Card>

                <Card className="metric-card-surface">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm">
                            <Compass className="size-4" />
                            Rekomendasi Strategis (DSS)
                        </CardTitle>
                        <CardDescription className="text-xs">Analisis akuisisi unit, peremajaan, dan performa cabang.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild size="sm" variant="outline" className="w-full">
                            <Link href="/dss">Jalankan Analisis</Link>
                        </Button>
                    </CardContent>
                </Card>
            </div>
        </PageShell>
    );
}
