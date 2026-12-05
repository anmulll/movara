import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from '@inertiajs/react';
import { Activity, CalendarClock, Car, Wrench } from 'lucide-react';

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

export function TeknisiDashboard({ userName, data }: { userName: string; data: TeknisiDashboardData }) {
    return (
        <PageShell>
            <PageHeader
                title="Bengkel & Servis Armada"
                description={`Halo ${userName} — pantau antrean work order, jadwal servis berkala, dan rekomendasi predictive maintenance.`}
                actions={
                    <>
                        <Button asChild size="sm" variant="outline">
                            <Link href="/predictive-maintenance">
                                <Activity className="size-4" />
                                Predictive Maintenance
                            </Link>
                        </Button>
                        <Button asChild size="sm">
                            <Link href="/maintenance">
                                <Wrench className="size-4" />
                                Buka Work Order
                            </Link>
                        </Button>
                    </>
                }
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Work Order Aktif" value={data.kpis.open_wo_count} icon={Wrench} note="Belum selesai / belum verifikasi" />
                <StatCard label="Jadwal Servis Aktif" value={data.kpis.due_schedules_count} icon={CalendarClock} note="Due & scheduled" />
                <StatCard label="Unit di Bengkel" value={data.kpis.maintenance_vehicles_count} icon={Car} note="Status Maintenance" />
                <StatCard label="Prediksi Risiko Tinggi" value={data.kpis.high_predictions_count} icon={Activity} note="HIGH / CRITICAL pending" />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle className="text-base">Antrean Work Order Bengkel</CardTitle>
                            <CardDescription>Kerjakan dan perbarui progres servis pada modul Maintenance.</CardDescription>
                        </div>
                        <Link href="/maintenance" className="text-muted-foreground hover:text-foreground text-xs">
                            Kelola →
                        </Link>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                        {data.work_orders.length === 0 ? (
                            <p className="text-muted-foreground py-4 text-center text-sm">Tidak ada work order aktif saat ini.</p>
                        ) : (
                            data.work_orders.map((wo) => (
                                <div key={wo.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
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

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle className="text-base">Peringatan Predictive Maintenance</CardTitle>
                            <CardDescription>Unit yang direkomendasikan segera dicek berdasarkan histori &amp; odometer.</CardDescription>
                        </div>
                        <Link href="/predictive-maintenance" className="text-muted-foreground hover:text-foreground text-xs">
                            Lihat semua →
                        </Link>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                        {data.predictions.length === 0 ? (
                            <p className="text-muted-foreground py-4 text-center text-sm">Belum ada rekomendasi predictive pending.</p>
                        ) : (
                            data.predictions.map((p) => (
                                <div key={p.id} className="rounded-lg border p-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-medium">{p.vehicle_label}</span>
                                        <StatusBadge status={p.predicted_risk} label={`${p.predicted_risk} (${p.risk_score})`} />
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
