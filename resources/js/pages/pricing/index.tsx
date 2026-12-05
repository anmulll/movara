import { FlashBanner } from '@/components/flash-banner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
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

    const submitSimulation = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/pricing', form, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dynamic Pricing" />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <FlashBanner />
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
                                <div className="space-y-2 rounded-md border p-3 text-sm">
                                    <div className="flex justify-between">
                                        <span>Subtotal</span>
                                        <span>
                                            {simulation.currency} {simulation.subtotal}
                                        </span>
                                    </div>
                                    <div className="flex justify-between font-semibold">
                                        <span>Total Akhir</span>
                                        <span>
                                            {simulation.currency} {simulation.total}
                                        </span>
                                    </div>
                                    <div className="border-t pt-2">
                                        <div className="text-muted-foreground mb-1 text-xs font-medium">Komponen:</div>
                                        {simulation.components.map((c, idx) => (
                                            <div key={idx} className="flex justify-between text-xs">
                                                <span>
                                                    {c.code} (×{c.multiplier}, qty {c.quantity})
                                                </span>
                                                <span>{c.amount}</span>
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
                                    <div key={r.id} className="space-y-1 rounded-md border p-3 text-sm">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium">
                                                {r.code} v{r.version} ({r.formula_key})
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <Badge variant={r.is_active ? 'default' : 'secondary'}>
                                                    {r.is_active ? 'Aktif' : 'Draft / Non-aktif'}
                                                </Badge>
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
            </div>
        </AppLayout>
    );
}
