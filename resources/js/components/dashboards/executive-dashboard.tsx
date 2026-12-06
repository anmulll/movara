import { DonutChart, PageHeader, PageShell, StatCard } from '@/components/studio-ui';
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
    const branches = data.bi.revenue?.by_branch ?? [];
    const maxBranchRevenue = Math.max(1, ...branches.map((b) => b.amount));
    const decisionCount = data.pending_risk_count + data.pending_reschedule_count + data.high_predictions_count;

    const fleetSegments = [
        { label: 'Disewa', value: fleet?.rented ?? 0, color: 'var(--chart-1)' },
        { label: 'Tersedia', value: fleet?.available ?? 0, color: 'var(--chart-2)' },
        { label: 'Dalam Perawatan', value: fleet?.maintenance ?? 0, color: 'var(--chart-3)' },
    ];

    return (
        <PageShell>
            <PageHeader
                title={data.is_owner ? 'Ringkasan Eksekutif — MOVARA' : 'Manajemen Cabang'}
                description={`Halo ${userName} — pantau kinerja pendapatan, pemakaian armada, dan hal-hal yang perlu diputuskan.`}
                actions={
                    <>
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                            <Link href="/dss">
                                <Compass className="size-4" />
                                Rekomendasi Cabang
                            </Link>
                        </Button>
                        <Button asChild size="sm" className="rounded-xl">
                            <Link href="/bi">
                                <BarChart3 className="size-4" />
                                Buka Laporan Bisnis
                            </Link>
                        </Button>
                    </>
                }
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    label="Pendapatan Bulan Ini"
                    value={`Rp ${revenueTotal.toLocaleString('id-ID')}`}
                    icon={TrendingUp}
                    note={
                        data.bi.revenue?.growth_pct !== null && data.bi.revenue?.growth_pct !== undefined
                            ? `Tumbuh ${data.bi.revenue.growth_pct}% dibanding bulan lalu`
                            : 'Total tagihan lunas periode berjalan'
                    }
                />
                <StatCard
                    label="Pemakaian Armada"
                    value={`${fleet?.utilization_rate_pct ?? 0}%`}
                    icon={Car}
                    note={`${fleet?.rented ?? 0} disewa • ${fleet?.available ?? 0} tersedia • ${fleet?.maintenance ?? 0} servis`}
                />
                <StatCard
                    label="Tingkat Pesanan Selesai"
                    value={`${data.bi.reservations.completion_rate_pct}%`}
                    icon={CalendarCheck}
                    note={`${data.bi.reservations.confirmed} terkonfirmasi dari ${data.bi.reservations.total} pesanan`}
                />
                <StatCard
                    label="Perlu Keputusan"
                    value={decisionCount}
                    icon={ShieldAlert}
                    note={`${data.pending_risk_count} risiko • ${data.pending_reschedule_count} ubah jadwal • ${data.high_predictions_count} servis`}
                />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-base">Distribusi Status Armada</CardTitle>
                        <CardDescription>Arahkan kursor pada grafik atau legenda untuk melihat rincian tiap status.</CardDescription>
                    </CardHeader>
                    <CardContent className="py-4">
                        <DonutChart segments={fleetSegments} centerLabel="Total Unit" />
                    </CardContent>
                </Card>

                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-base">Pendapatan per Cabang</CardTitle>
                        <CardDescription>Kontribusi pendapatan terverifikasi bulan berjalan.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {branches.length === 0 ? (
                            <p className="text-muted-foreground py-8 text-center text-sm">Belum ada pendapatan tercatat bulan ini.</p>
                        ) : (
                            branches.map((b) => (
                                <div key={b.branch_id} className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-medium">{b.branch_name}</span>
                                        <span className="font-semibold tabular-nums">Rp {b.amount.toLocaleString('id-ID')}</span>
                                    </div>
                                    <div className="bg-muted h-2.5 w-full overflow-hidden rounded-full">
                                        <div
                                            className="h-full rounded-full transition-all duration-500"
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
                <Card className="metric-card-surface interactive-card rounded-2xl">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm">
                            <ShieldAlert className="size-4 text-rose-600 dark:text-rose-400" />
                            Tinjauan Risiko Manual ({data.pending_risk_count})
                        </CardTitle>
                        <CardDescription className="text-xs">Tinjau transaksi berisiko tinggi atau kritis yang tertahan.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild size="sm" variant="outline" className="w-full rounded-xl">
                            <Link href="/risk">Buka Keamanan &amp; Risiko</Link>
                        </Button>
                    </CardContent>
                </Card>

                <Card className="metric-card-surface interactive-card rounded-2xl">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm">
                            <Activity className="size-4 text-amber-600 dark:text-amber-400" />
                            Prediksi Servis ({data.high_predictions_count})
                        </CardTitle>
                        <CardDescription className="text-xs">Jadwalkan servis rutin untuk unit yang berisiko tinggi.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild size="sm" variant="outline" className="w-full rounded-xl">
                            <Link href="/predictive-maintenance">Lihat Prediksi</Link>
                        </Button>
                    </CardContent>
                </Card>

                <Card className="metric-card-surface interactive-card rounded-2xl">
                    <CardHeader className="pb-2">
                        <CardTitle className="flex items-center gap-2 text-sm">
                            <Compass className="size-4 text-primary" />
                            Rekomendasi Strategis
                        </CardTitle>
                        <CardDescription className="text-xs">Analisis penambahan unit, peremajaan armada, dan performa cabang.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild size="sm" variant="outline" className="w-full rounded-xl">
                            <Link href="/dss">Jalankan Analisis</Link>
                        </Button>
                    </CardContent>
                </Card>
            </div>
        </PageShell>
    );
}
