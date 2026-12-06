import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from '@inertiajs/react';
import { Activity, CalendarClock, Car, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface TeknisiDashboardData {
    kpis: {
        open_wo_count: number;
        due_schedules_count: number;
        maintenance_vehicles_count: number;
        high_predictions_count: number;
    };
    work_orders: {
        id: number;
        work_order_number: string;
        vehicle_id: number;
        title: string;
        priority: string;
        status: string;
        opened_at: string | null;
    }[];
    predictions: {
        id: number;
        vehicle_label: string;
        predicted_risk: string;
        risk_score: number;
        recommended_action: string;
        recommended_due_date: string | null;
    }[];
}

function priorityBorder(priority: string): string {
    const p = priority.toLowerCase();
    if (p === 'critical' || p === 'high') return 'border-l-4 border-l-rose-500';
    if (p === 'medium') return 'border-l-4 border-l-amber-500';
    return 'border-l-4 border-l-emerald-500';
}

function riskLabel(risk: string): string {
    const map: Record<string, string> = {
        CRITICAL: 'Kritis',
        HIGH: 'Tinggi',
        MEDIUM: 'Sedang',
        LOW: 'Rendah',
    };
    return map[risk.toUpperCase()] ?? risk;
}

export function TeknisiDashboard({ userName, data }: { userName: string; data: TeknisiDashboardData }) {
    const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress'>('all');

    const filteredOrders = useMemo(() => {
        if (statusFilter === 'all') return data.work_orders;
        return data.work_orders.filter((wo) => wo.status === statusFilter);
    }, [data.work_orders, statusFilter]);

    return (
        <PageShell>
            <PageHeader
                title="Bengkel & Perawatan Armada"
                description={`Halo ${userName} — pantau antrean tugas servis, jadwal perawatan rutin, dan pengingat kondisi kendaraan.`}
                actions={
                    <>
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                            <Link href="/predictive-maintenance">
                                <Activity className="size-4" />
                                Prediksi Servis
                            </Link>
                        </Button>
                        <Button asChild size="sm" className="rounded-xl">
                            <Link href="/maintenance">
                                <Wrench className="size-4" />
                                Buka Daftar Servis
                            </Link>
                        </Button>
                    </>
                }
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Tugas Servis Aktif" value={data.kpis.open_wo_count} icon={Wrench} note="Belum selesai dikerjakan atau diperiksa" />
                <StatCard label="Jadwal Servis Rutin" value={data.kpis.due_schedules_count} icon={CalendarClock} note="Sudah waktunya atau terjadwal" />
                <StatCard label="Unit di Bengkel" value={data.kpis.maintenance_vehicles_count} icon={Car} note="Sedang dalam perawatan" />
                <StatCard label="Perlu Segera Dicek" value={data.kpis.high_predictions_count} icon={Activity} note="Prioritas tinggi menunggu pengecekan" />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Card className="rounded-2xl">
                    <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle className="text-base">Antrean Tugas Servis Bengkel</CardTitle>
                            <CardDescription>Kerjakan dan perbarui perkembangan servis di menu Perawatan Armada.</CardDescription>
                        </div>
                        <div className="border-border bg-muted/40 inline-flex rounded-xl border p-1 text-xs">
                            {[
                                { id: 'all', label: 'Semua' },
                                { id: 'open', label: 'Belum Dikerjakan' },
                                { id: 'in_progress', label: 'Sedang Dikerjakan' },
                            ].map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setStatusFilter(opt.id as 'all' | 'open' | 'in_progress')}
                                    className={`rounded-lg px-2.5 py-1 transition-colors ${
                                        statusFilter === opt.id ? 'bg-background text-foreground font-medium shadow-xs' : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                        {filteredOrders.length === 0 ? (
                            <p className="text-muted-foreground py-6 text-center text-sm">Tidak ada tugas servis pada filter ini.</p>
                        ) : (
                            filteredOrders.map((wo) => (
                                <div
                                    key={wo.id}
                                    className={`hover:bg-muted/40 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3.5 transition-colors ${priorityBorder(wo.priority)}`}
                                >
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs font-semibold">{wo.work_order_number}</span>
                                            <StatusBadge status={wo.priority} />
                                        </div>
                                        <div className="mt-1 text-sm font-medium">{wo.title}</div>
                                        <div className="text-muted-foreground text-xs">Unit #{wo.vehicle_id} • Dibuka {wo.opened_at ?? '-'}</div>
                                    </div>
                                    <StatusBadge status={wo.status} />
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>

                <Card className="rounded-2xl">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle className="text-base">Pengingat Prediksi Servis</CardTitle>
                            <CardDescription>Unit yang disarankan segera dicek berdasarkan riwayat dan jarak tempuh.</CardDescription>
                        </div>
                        <Link href="/predictive-maintenance" className="text-muted-foreground hover:text-foreground text-xs font-medium">
                            Lihat semua →
                        </Link>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                        {data.predictions.length === 0 ? (
                            <p className="text-muted-foreground py-6 text-center text-sm">Belum ada pengingat servis yang menunggu.</p>
                        ) : (
                            data.predictions.map((p) => (
                                <div key={p.id} className="hover:bg-muted/40 rounded-xl border p-3.5 transition-colors">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-medium">{p.vehicle_label}</span>
                                        <StatusBadge status={p.predicted_risk} label={`${riskLabel(p.predicted_risk)} (${p.risk_score})`} />
                                    </div>
                                    <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{p.recommended_action}</p>
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>
            </div>
        </PageShell>
    );
}
