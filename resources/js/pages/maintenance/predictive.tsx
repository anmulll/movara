import { FlashBanner } from '@/components/flash-banner';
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
    { title: 'Predictive Maintenance', href: '/predictive-maintenance' },
];

function riskBadge(risk: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    if (risk === 'CRITICAL' || risk === 'HIGH') return 'destructive';
    if (risk === 'MEDIUM') return 'secondary';
    return 'outline';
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
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Predictive Maintenance" />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <FlashBanner />

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-xl font-semibold">Predictive Maintenance</h1>
                        <p className="text-muted-foreground text-sm">
                            Rekomendasi kebutuhan servis berdasarkan odometer, umur, penggunaan, histori kerusakan, biaya, dan downtime.
                        </p>
                    </div>
                    {canGenerate && (
                        <Button onClick={() => router.post('/predictive-maintenance/generate')}>
                            <Activity className="mr-2 h-4 w-4" />
                            Jalankan Analisis Armada
                        </Button>
                    )}
                </div>

                <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription>
                        Menggunakan metode baseline rule-based transparan (<code>rule_baseline_v1</code>) — bukan machine learning — sehingga
                        setiap faktor pemicu dan skor dapat dijelaskan dan diaudit.
                    </AlertDescription>
                </Alert>

                {predictions.length === 0 ? (
                    <Card>
                        <CardHeader className="items-center text-center">
                            <Activity className="text-muted-foreground mb-2 h-8 w-8" />
                            <CardTitle className="text-base">Belum ada hasil analisis predictive maintenance</CardTitle>
                            <CardDescription>
                                Klik &ldquo;Jalankan Analisis Armada&rdquo; untuk mengevaluasi seluruh kendaraan pada cakupan cabang Anda.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <div className="grid gap-3">
                        {predictions.map((p) => (
                            <Card key={p.id}>
                                <CardHeader className="pb-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <CardTitle className="text-base">{p.vehicle_label}</CardTitle>
                                            <Badge variant={riskBadge(p.predicted_risk)}>
                                                {p.predicted_risk} ({p.risk_score})
                                            </Badge>
                                            <Badge variant="outline">{p.status}</Badge>
                                        </div>
                                        <span className="text-muted-foreground text-xs">
                                            {p.branch_name} • {p.model_version} • {p.generated_at}
                                        </span>
                                    </div>
                                    <CardDescription>{p.recommended_action}</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 text-xs">
                                    <div className="flex flex-wrap gap-x-5 gap-y-1">
                                        <span>Odometer: <strong>{p.input_snapshot_json.odometer_km.toLocaleString()} km</strong></span>
                                        <span>Umur: <strong>{p.input_snapshot_json.vehicle_age_years} thn</strong></span>
                                        <span>Booking (90h): <strong>{p.input_snapshot_json.recent_bookings_90d}</strong></span>
                                        <span>WO / Corrective (180h): <strong>{p.input_snapshot_json.work_orders_180d} / {p.input_snapshot_json.corrective_orders_180d}</strong></span>
                                        <span>Biaya (180h): <strong>IDR {p.input_snapshot_json.total_cost_180d.toLocaleString()}</strong></span>
                                        {p.recommended_due_date && (
                                            <span>Target Servis: <strong>{p.recommended_due_date}</strong></span>
                                        )}
                                    </div>

                                    {p.input_snapshot_json.triggered_factors?.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {p.input_snapshot_json.triggered_factors.map((f) => (
                                                <Badge key={f.code} variant="secondary">
                                                    {f.label} (+{f.points})
                                                </Badge>
                                            ))}
                                        </div>
                                    )}

                                    {canSchedule && p.status === 'pending' && (
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            <Button
                                                size="sm"
                                                onClick={() => router.post(`/predictive-maintenance/${p.id}/schedule`)}
                                            >
                                                Jadwalkan Maintenance
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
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
            </div>
        </AppLayout>
    );
}
