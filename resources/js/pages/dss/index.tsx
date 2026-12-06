import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, useForm } from '@inertiajs/react';
import { Compass } from 'lucide-react';

interface BranchItem {
    id: number;
    code: string;
    name: string;
}

interface DssRunItem {
    id: number;
    analysis_type: string;
    period_start: string;
    period_end: string;
    generated_at: string;
    result_json: {
        sufficient_data: boolean;
        summary: string;
        indicators?: Record<string, unknown>;
        recommendations?: { priority: string; message: string }[];
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Rekomendasi Cabang', href: '/dss' },
];

const ANALYSIS_TYPE_LABELS: Record<string, string> = {
    vehicle_acquisition: 'Penambahan Kendaraan',
    fleet_retirement: 'Peremajaan / Pensiun Unit',
    branch_performance: 'Performa Cabang',
};

function analysisTypeLabel(type: string): string {
    return ANALYSIS_TYPE_LABELS[type] ?? type;
}

export default function DssIndex({
    runs,
    branches,
    analysisTypes,
}: {
    runs: DssRunItem[];
    branches: BranchItem[];
    analysisTypes: string[];
}) {
    const today = new Date().toISOString().slice(0, 10);
    const monthStart = `${today.slice(0, 8)}01`;

    const form = useForm({
        analysis_type: analysisTypes[0] ?? 'vehicle_acquisition',
        period_start: monthStart,
        period_end: today,
        branch_id: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/dss/run');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Rekomendasi Cabang" />
            <PageShell>
                <PageHeader
                    title="Rekomendasi Pengelolaan Armada & Cabang"
                    description="Analisis penambahan kendaraan, peremajaan armada, dan performa tiap cabang sebagai bahan pertimbangan manajemen."
                />
                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Riwayat Analisis" value={runs.length} icon={Compass} />
                    <StatCard label="Jenis Analisis" value={analysisTypes.length} />
                    <StatCard label="Cabang Tersedia" value={branches.length} />
                </div>

                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-base">Buat Analisis Baru</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
                            <div className="space-y-1.5">
                                <Label>Jenis Analisis</Label>
                                <Select value={form.data.analysis_type} onValueChange={(v) => form.setData('analysis_type', v)}>
                                    <SelectTrigger className="h-10 w-56 rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="vehicle_acquisition">Penambahan Kendaraan</SelectItem>
                                        <SelectItem value="fleet_retirement">Peremajaan / Pensiun Unit</SelectItem>
                                        <SelectItem value="branch_performance">Performa Cabang</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="period_start">Mulai</Label>
                                <Input
                                    id="period_start"
                                    type="date"
                                    className="h-10 rounded-xl"
                                    value={form.data.period_start}
                                    onChange={(e) => form.setData('period_start', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="period_end">Selesai</Label>
                                <Input
                                    id="period_end"
                                    type="date"
                                    className="h-10 rounded-xl"
                                    value={form.data.period_end}
                                    onChange={(e) => form.setData('period_end', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Cabang</Label>
                                <Select
                                    value={form.data.branch_id || 'all'}
                                    onValueChange={(v) => form.setData('branch_id', v === 'all' ? '' : v)}
                                >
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
                            <Button type="submit" className="h-10 rounded-xl" disabled={form.processing}>
                                {form.processing ? 'Menganalisis...' : 'Jalankan Analisis'}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {runs.length === 0 ? (
                    <Card className="rounded-2xl">
                        <CardHeader className="items-center text-center">
                            <Compass className="text-muted-foreground mb-2 h-8 w-8" />
                            <CardTitle className="text-base">Belum ada riwayat analisis</CardTitle>
                            <CardDescription>Pilih jenis analisis dan periode di atas untuk menghasilkan rekomendasi.</CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <div className="space-y-3">
                        {runs.map((r) => (
                            <Card key={r.id} className="rounded-2xl">
                                <CardHeader className="pb-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <CardTitle className="text-base">{analysisTypeLabel(r.analysis_type)}</CardTitle>
                                            <StatusBadge
                                                status={r.result_json.sufficient_data ? 'active' : 'pending'}
                                                label={r.result_json.sufficient_data ? 'Data Cukup' : 'Data Terbatas'}
                                            />
                                        </div>
                                        <span className="text-muted-foreground text-xs">
                                            Periode {r.period_start} s/d {r.period_end} • {r.generated_at}
                                        </span>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-2.5 text-sm">
                                    {!r.result_json.sufficient_data ? (
                                        <Alert className="rounded-xl">
                                            <AlertDescription>{r.result_json.summary}</AlertDescription>
                                        </Alert>
                                    ) : (
                                        <>
                                            <p className="text-muted-foreground">{r.result_json.summary}</p>
                                            {r.result_json.recommendations?.map((rec, idx) => (
                                                <div key={idx} className="bg-muted/40 flex items-start gap-2.5 rounded-xl border p-3 text-xs">
                                                    <StatusBadge status={rec.priority} />
                                                    <span className="leading-relaxed">{rec.message}</span>
                                                </div>
                                            ))}
                                        </>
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
