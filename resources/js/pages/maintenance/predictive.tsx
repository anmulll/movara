import { FlashBanner } from '@/components/flash-banner';
import { EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { Activity, Info } from 'lucide-react';

interface TriggeredFactor {
    code: string;
    label: string;
    points: number;
    value: unknown;
}

interface PredictionItem {
    id: number;
    vehicle_label: string;
    branch_name: string;
    model_version: string;
    predicted_risk: string;
    risk_score: number;
    recommended_action: string;
    recommended_due_date: string | null;
    input_snapshot_json: {
        odometer_km: number;
        vehicle_age_years: number;
        recent_bookings_90d: number;
        work_orders_180d: number;
        corrective_orders_180d: number;
        total_cost_180d: number;
        downtime_minutes_180d: number;
        triggered_factors: TriggeredFactor[];
    };
    status: string;
    followed_up_schedule_id: number | null;
    generated_at: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Prediksi Servis', href: '/predictive-maintenance' },
];

function riskLabel(risk: string): string {
    const map: Record<string, string> = {
        CRITICAL: 'Kritis',
        HIGH: 'Tinggi',
        MEDIUM: 'Sedang',
        LOW: 'Rendah',
    };
    return map[risk.toUpperCase()] ?? risk;
}

export default function PredictiveMaintenancePage({
    predictions,
    canGenerate,
    canSchedule,
}: {
    predictions: PredictionItem[];
    canGenerate: boolean;
    canSchedule: boolean;
}) {
    const highCount = predictions.filter((p) => p.predicted_risk === 'HIGH' || p.predicted_risk === 'CRITICAL').length;
    const pendingCount = predictions.filter((p) => p.status === 'pending').length;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Prediksi Servis" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Prediksi Jadwal Servis"
                    description="Perkiraan kebutuhan perawatan kendaraan berdasarkan jarak tempuh, usia unit, frekuensi pemakaian, riwayat kerusakan, dan biaya."
                    actions={
                        canGenerate ? (
                            <Button size="sm" className="rounded-xl" onClick={() => router.post('/predictive-maintenance/generate')}>
                                <Activity className="size-4" />
                                Periksa Kondisi Armada
                            </Button>
                        ) : undefined
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Pengingat" value={predictions.length} icon={Activity} />
                    <StatCard label="Prioritas Tinggi & Kritis" value={highCount} />
                    <StatCard label="Menunggu Tindak Lanjut" value={pendingCount} />
                </div>

                <Alert className="rounded-2xl">
                    <Info className="h-4 w-4" />
                    <AlertDescription>
                        Perhitungan ini menggunakan penilaian standar berbasis riwayat servis dan jarak tempuh, sehingga setiap alasan dan skornya mudah dipahami tim bengkel.
                    </AlertDescription>
                </Alert>

                {predictions.length === 0 ? (
                    <Card className="rounded-2xl">
                        <EmptyState
                            icon={Activity}
                            title="Belum ada hasil pemeriksaan armada"
                            description="Klik 'Periksa Kondisi Armada' untuk mengecek kendaraan yang memerlukan servis."
                        />
                    </Card>
                ) : (
                    <div className="grid gap-3">
                        {predictions.map((p) => (
                            <Card key={p.id} className="metric-card-surface rounded-2xl">
                                <CardHeader className="pb-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <CardTitle className="text-base">{p.vehicle_label}</CardTitle>
                                            <StatusBadge status={p.predicted_risk} label={`${riskLabel(p.predicted_risk)} (${p.risk_score})`} />
                                            <StatusBadge status={p.status} />
                                        </div>
                                        <span className="text-muted-foreground text-xs">
                                            {p.branch_name} • {p.generated_at}
                                        </span>
                                    </div>
                                    <CardDescription>{p.recommended_action}</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 text-xs">
                                    <div className="space-y-1">
                                        <div className="flex justify-between text-[11px]">
                                            <span className="text-muted-foreground">Skor Risiko Kebutuhan Servis</span>
                                            <span className="font-semibold tabular-nums">{p.risk_score}/100</span>
                                        </div>
                                        <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
                                            <div
                                                className={`h-full rounded-full transition-all duration-500 ${
                                                    p.predicted_risk === 'CRITICAL' || p.predicted_risk === 'HIGH'
                                                        ? 'bg-rose-500'
                                                        : p.predicted_risk === 'MEDIUM'
                                                          ? 'bg-amber-500'
                                                          : 'bg-emerald-500'
                                                }`}
                                                style={{ width: `${Math.min(100, Math.max(4, p.risk_score))}%` }}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-x-5 gap-y-1">
                                        <span>Odometer: <strong>{Number(p.input_snapshot_json?.odometer_km ?? 0).toLocaleString('id-ID')} km</strong></span>
                                        <span>Umur: <strong>{p.input_snapshot_json?.vehicle_age_years ?? 0} thn</strong></span>
                                        <span>Pemesanan (90 hari): <strong>{p.input_snapshot_json?.recent_bookings_90d ?? 0}</strong></span>
                                        <span>Servis / Perbaikan (180 hari): <strong>{p.input_snapshot_json?.work_orders_180d ?? 0} / {p.input_snapshot_json?.corrective_orders_180d ?? 0}</strong></span>
                                        <span>Biaya (180 hari): <strong>Rp {Number(p.input_snapshot_json?.total_cost_180d ?? 0).toLocaleString('id-ID')}</strong></span>
                                        {p.recommended_due_date && (
                                            <span>Target Servis: <strong>{p.recommended_due_date}</strong></span>
                                        )}
                                    </div>

                                    {(p.input_snapshot_json?.triggered_factors?.length ?? 0) > 0 && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {(p.input_snapshot_json?.triggered_factors ?? []).map((f) => (
                                                <Badge key={f.code} variant="secondary" className="rounded-lg">
                                                    {f.label} (+{f.points})
                                                </Badge>
                                            ))}
                                        </div>
                                    )}

                                    {canSchedule && p.status === 'pending' && (
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            <Button
                                                size="sm"
                                                className="rounded-xl"
                                                onClick={() => router.post(`/predictive-maintenance/${p.id}/schedule`)}
                                            >
                                                Jadwalkan Servis
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="rounded-xl"
                                                onClick={() => router.post(`/predictive-maintenance/${p.id}/dismiss`)}
                                            >
                                                Abaikan
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </PageShell>
        </AppLayout>
    );
}
