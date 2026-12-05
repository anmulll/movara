import { FlashBanner } from '@/components/flash-banner';
import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Calculator } from 'lucide-react';
import { useState } from 'react';

interface RuleSetItem {
    id: number;
    code: string;
    version: number;
    formula_key: string;
    is_active: boolean;
    config_json: Record<string, unknown>;
    approved_at: string | null;
}

interface SimulationComponent {
    code: string;
    base_amount: string;
    multiplier: string;
    quantity: string;
    amount: string;
}

interface SimulationResult {
    subtotal: string;
    total: string;
    currency: string;
    components: SimulationComponent[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Dynamic Pricing', href: '/pricing' },
];

export default function PricingIndex({
    ruleSets,
    hasActiveRule,
    canManageRules,
    simulation,
    simulationError,
    filters,
}: {
    ruleSets: RuleSetItem[];
    hasActiveRule: boolean;
    canManageRules: boolean;
    simulation: SimulationResult | null;
    simulationError: string | null;
    filters: { base_price: string; days: string; discount_rate: string; extra_amount: string; risk_level: string };
}) {
    const [form, setForm] = useState(filters);
    const ruleForm = useForm({
        code: 'default',
        demand_multiplier: '1.15',
        season_from: '',
        season_to: '',
        season_multiplier: '',
    });

    const submitSimulation = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/pricing', form, { preserveState: true, replace: true });
    };

    const submitNewRule = (e: React.FormEvent) => {
        e.preventDefault();
        ruleForm.post('/pricing/rules', {
            onSuccess: () => ruleForm.reset('season_from', 'season_to', 'season_multiplier'),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dynamic Pricing" />
            <PageShell>
                <FlashBanner />
                <PageHeader
                    title="Dynamic Pricing"
                    description="Kelola rule set harga sewa dan uji simulasi kalkulasi rincian biaya."
                    badge={<StatusBadge status={hasActiveRule ? 'active' : 'draft'} label={hasActiveRule ? 'Rule Aktif' : 'Draft Only'} />}
                />
                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Rule Set" value={ruleSets.length} icon={Calculator} />
                    <StatCard label="Status Rule" value={hasActiveRule ? 'Aktif' : 'Draft'} />
                    <StatCard label="Formula" value="multiplicative_v1" />
                </div>
                {!hasActiveRule && (
                    <Alert>
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                            Seluruh <strong>Pricing Rule Set</strong> saat ini berstatus <strong>Draft (Non-aktif)</strong> menunggu pengesahan
                            keputusan tim (<code>D-03 / D-17</code>). Simulasi harga produksi otomatis ditolak selama belum ada rule set aktif.
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Calculator className="h-5 w-5" />
                                <CardTitle className="text-base">Simulasi Kalkulator Harga</CardTitle>
                            </div>
                            <CardDescription>Formula PR-007 (`multiplicative_v1`): Base × Durasi × Demand × Season − Diskon + Tambahan.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <form onSubmit={submitSimulation} className="space-y-3">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div>
                                        <Label htmlFor="base_price">Harga Dasar / Hari (IDR)</Label>
                                        <Input
                                            id="base_price"
                                            type="number"
                                            value={form.base_price}
                                            onChange={(e) => setForm({ ...form, base_price: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="days">Durasi (Hari)</Label>
                                        <Input
                                            id="days"
                                            type="number"
                                            min={1}
                                            value={form.days}
                                            onChange={(e) => setForm({ ...form, days: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="discount_rate">Diskon Member (0 - 1)</Label>
                                        <Input
                                            id="discount_rate"
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            max={1}
                                            value={form.discount_rate}
                                            onChange={(e) => setForm({ ...form, discount_rate: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="extra_amount">Biaya Tambahan (IDR)</Label>
                                        <Input
                                            id="extra_amount"
                                            type="number"
                                            min={0}
                                            value={form.extra_amount}
                                            onChange={(e) => setForm({ ...form, extra_amount: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <Button type="submit">Hitung Simulasi</Button>
                            </form>

                            {simulationError && (
                                <Alert variant="destructive">
                                    <AlertDescription>{simulationError}</AlertDescription>
                                </Alert>
                            )}

                            {simulation && (
                                <div className="metric-card-surface space-y-3 rounded-xl border p-4 text-sm">
                                    <div className="flex items-baseline justify-between border-b pb-3">
                                        <div>
                                            <span className="text-muted-foreground block text-xs">Estimasi Total Akhir</span>
                                            <span className="text-muted-foreground text-xs tabular-nums">
                                                Subtotal: {simulation.currency} {Number(simulation.subtotal).toLocaleString('id-ID')}
                                            </span>
                                        </div>
                                        <span className="text-2xl font-semibold tracking-tight tabular-nums">
                                            {simulation.currency} {Number(simulation.total).toLocaleString('id-ID')}
                                        </span>
                                    </div>
                                    <div className="space-y-2">
                                        <div className="text-muted-foreground text-xs font-medium">Rincian Komponen Kalkulasi:</div>
                                        {simulation.components.map((c, idx) => (
                                            <div key={idx} className="bg-background/80 flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                                                <div>
                                                    <span className="font-mono font-semibold">{c.code}</span>
                                                    <span className="text-muted-foreground ml-2">
                                                        (×{c.multiplier}, qty {c.quantity})
                                                    </span>
                                                </div>
                                                <span className="font-semibold tabular-nums">
                                                    {simulation.currency} {Number(c.amount).toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Daftar Pricing Rule Set</CardTitle>
                            <CardDescription>Snapshot harga transaksi lama tidak berubah ketika versi rule baru diaktifkan.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {ruleSets.length === 0 ? (
                                <p className="text-muted-foreground text-sm">Belum ada rule set tersimpan.</p>
                            ) : (
                                ruleSets.map((r) => (
                                    <div key={r.id} className="space-y-1 rounded-xl border p-3 text-sm">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium">
                                                {r.code} v{r.version} ({r.formula_key})
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <StatusBadge status={r.is_active ? 'active' : 'draft'} label={r.is_active ? 'Aktif' : 'Draft'} />
                                                {!r.is_active && canManageRules && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => router.post(`/pricing/rules/${r.id}/approve`)}
                                                    >
                                                        Aktifkan
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        <pre className="bg-muted overflow-x-auto rounded p-2 text-xs">
                                            {JSON.stringify(r.config_json, null, 2)}
                                        </pre>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>

                {canManageRules && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Buat Versi Rule Set Baru (Draft)</CardTitle>
                            <CardDescription>
                                Khusus Owner / Manager Cabang. Rule baru disimpan sebagai Draft sampai Anda klik Aktifkan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={submitNewRule} className="grid gap-3 sm:grid-cols-5 sm:items-end">
                                <div>
                                    <Label htmlFor="rule_code">Kode</Label>
                                    <Input
                                        id="rule_code"
                                        value={ruleForm.data.code}
                                        onChange={(e) => ruleForm.setData('code', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="demand_multiplier">Demand Multiplier</Label>
                                    <Input
                                        id="demand_multiplier"
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        value={ruleForm.data.demand_multiplier}
                                        onChange={(e) => ruleForm.setData('demand_multiplier', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="season_from">Season Dari (MM-DD)</Label>
                                    <Input
                                        id="season_from"
                                        placeholder="12-20"
                                        value={ruleForm.data.season_from}
                                        onChange={(e) => ruleForm.setData('season_from', e.target.value)}
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="season_to">Season Sampai (MM-DD)</Label>
                                    <Input
                                        id="season_to"
                                        placeholder="01-05"
                                        value={ruleForm.data.season_to}
                                        onChange={(e) => ruleForm.setData('season_to', e.target.value)}
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <div className="flex-1">
                                        <Label htmlFor="season_multiplier">Season ×</Label>
                                        <Input
                                            id="season_multiplier"
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            placeholder="1.25"
                                            value={ruleForm.data.season_multiplier}
                                            onChange={(e) => ruleForm.setData('season_multiplier', e.target.value)}
                                        />
                                    </div>
                                    <Button type="submit" className="self-end" disabled={ruleForm.processing}>
                                        Simpan Draft
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                )}
            </PageShell>
        </AppLayout>
    );
}
