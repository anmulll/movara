import { FlashBanner } from '@/components/flash-banner';
import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { formatFieldKey, formatFieldValue, formatPricingCode } from '@/lib/labels';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Calculator, Tag } from 'lucide-react';
import { useState } from 'react';

interface PromoVoucherItem {
    id: number;
    code: string;
    name: string;
    discount_type: string;
    discount_value: number;
    min_days: number;
    max_discount: number | null;
    quota: number | null;
    used_count: number;
    valid_until: string | null;
    is_active: boolean;
}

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
    { title: 'Tarif Otomatis', href: '/pricing' },
];

export default function PricingIndex({
    ruleSets,
    vouchers = [],
    hasActiveRule,
    canManageRules,
    simulation,
    simulationError,
    filters,
}: {
    ruleSets: RuleSetItem[];
    vouchers?: PromoVoucherItem[];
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

    const voucherForm = useForm({
        code: '',
        name: '',
        discount_type: 'percent',
        discount_value: '10',
        min_days: '1',
        max_discount: '',
        quota: '50',
        valid_until: '',
    });

    const submitVoucher = (e: React.FormEvent) => {
        e.preventDefault();
        voucherForm.post('/pricing/vouchers', {
            onSuccess: () => voucherForm.reset('code', 'name', 'max_discount', 'valid_until'),
        });
    };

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
            <Head title="Tarif Otomatis" />
            <PageShell>
                <FlashBanner />
                <PageHeader
                    title="Tarif Otomatis"
                    description="Atur ketentuan harga sewa dan uji perkiraan rincian biaya."
                    badge={<StatusBadge status={hasActiveRule ? 'active' : 'draft'} label={hasActiveRule ? 'Ketentuan Aktif' : 'Masih Draf'} />}
                />
                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Aturan Tarif" value={ruleSets.length} icon={Calculator} />
                    <StatCard label="Status Ketentuan" value={hasActiveRule ? 'Aktif' : 'Draf'} />
                    <StatCard label="Metode Hitung" value="Otomatis Bertingkat" />
                </div>
                {!hasActiveRule && (
                    <Alert className="rounded-2xl">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                            Seluruh <strong>Aturan Tarif</strong> saat ini masih berstatus <strong>Draf</strong> dan menunggu persetujuan tim.
                            Simulasi tarif resmi belum dapat dijalankan sebelum ada aturan yang disetujui.
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card className="rounded-2xl">
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Calculator className="h-5 w-5" />
                                <CardTitle className="text-base">Simulasi Kalkulator Harga</CardTitle>
                            </div>
                            <CardDescription>
                                Rumus perhitungan: Harga Dasar × Durasi × Faktor Permintaan × Faktor Musim − Diskon + Biaya Tambahan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <form onSubmit={submitSimulation} className="space-y-3">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="base_price">Harga Dasar / Hari (Rp)</Label>
                                        <Input
                                            id="base_price"
                                            type="number"
                                            className="h-10 rounded-xl tabular-nums"
                                            value={form.base_price}
                                            onChange={(e) => setForm({ ...form, base_price: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="days">Durasi (Hari)</Label>
                                        <Input
                                            id="days"
                                            type="number"
                                            min={1}
                                            className="h-10 rounded-xl tabular-nums"
                                            value={form.days}
                                            onChange={(e) => setForm({ ...form, days: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="discount_rate">Diskon Member (0 – 1)</Label>
                                        <Input
                                            id="discount_rate"
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            max={1}
                                            className="h-10 rounded-xl tabular-nums"
                                            value={form.discount_rate}
                                            onChange={(e) => setForm({ ...form, discount_rate: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="extra_amount">Biaya Tambahan (Rp)</Label>
                                        <Input
                                            id="extra_amount"
                                            type="number"
                                            min={0}
                                            className="h-10 rounded-xl tabular-nums"
                                            value={form.extra_amount}
                                            onChange={(e) => setForm({ ...form, extra_amount: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <Button type="submit" className="rounded-xl">
                                    Hitung Simulasi
                                </Button>
                            </form>

                            {simulationError && (
                                <Alert variant="destructive" className="rounded-xl">
                                    <AlertDescription>{simulationError}</AlertDescription>
                                </Alert>
                            )}

                            {simulation && (
                                <div className="metric-card-surface space-y-3 rounded-xl border p-4 text-sm">
                                    <div className="flex items-baseline justify-between border-b pb-3">
                                        <div>
                                            <span className="text-muted-foreground block text-xs">Estimasi Total Akhir</span>
                                            <span className="text-muted-foreground text-xs tabular-nums">
                                                Subtotal: {simulation.currency === 'IDR' ? 'Rp' : simulation.currency}{' '}
                                                {Number(simulation.subtotal).toLocaleString('id-ID')}
                                            </span>
                                        </div>
                                        <span className="text-2xl font-semibold tracking-tight tabular-nums">
                                            {simulation.currency === 'IDR' ? 'Rp' : simulation.currency}{' '}
                                            {Number(simulation.total).toLocaleString('id-ID')}
                                        </span>
                                    </div>
                                    <div className="space-y-2">
                                        <div className="text-muted-foreground text-xs font-medium">Rincian Komponen Kalkulasi:</div>
                                        {simulation.components.map((c, idx) => (
                                            <div key={idx} className="bg-background/80 flex items-center justify-between rounded-lg border px-3 py-2 text-xs">
                                                <div>
                                                    <span className="font-semibold">{formatPricingCode(c.code)}</span>
                                                    <span className="text-muted-foreground ml-2">
                                                        (×{c.multiplier}, jml {c.quantity})
                                                    </span>
                                                </div>
                                                <span className="font-semibold tabular-nums">
                                                    {simulation.currency === 'IDR' ? 'Rp' : simulation.currency}{' '}
                                                    {Number(c.amount).toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="rounded-2xl">
                        <CardHeader>
                            <CardTitle className="text-base">Daftar Aturan Tarif</CardTitle>
                            <CardDescription>Harga transaksi yang sudah tercatat tidak berubah ketika versi aturan baru diaktifkan.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {ruleSets.length === 0 ? (
                                <p className="text-muted-foreground text-sm">Belum ada aturan tarif tersimpan.</p>
                            ) : (
                                ruleSets.map((r) => (
                                    <div key={r.id} className="space-y-2 rounded-xl border p-3.5 text-sm">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium">
                                                {formatPricingCode(r.code)} — Versi {r.version}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <StatusBadge status={r.is_active ? 'active' : 'draft'} label={r.is_active ? 'Aktif' : 'Draf'} />
                                                {!r.is_active && canManageRules && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="rounded-xl"
                                                        onClick={() => router.post(`/pricing/rules/${r.id}/approve`)}
                                                    >
                                                        Aktifkan
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        <div className="bg-muted/60 space-y-1 rounded-xl p-3 text-xs">
                                            {Object.entries(r.config_json ?? {}).map(([k, v]) => (
                                                <div key={k} className="flex justify-between gap-2">
                                                    <span className="text-muted-foreground">{formatFieldKey(k)}</span>
                                                    <span className="text-right font-medium tabular-nums">{formatFieldValue(v)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>

                {canManageRules && (
                    <Card className="rounded-2xl">
                        <CardHeader>
                            <CardTitle className="text-base">Buat Draf Aturan Tarif Baru</CardTitle>
                            <CardDescription>
                                Khusus Pemilik / Manajer Cabang. Aturan baru disimpan sebagai draf hingga Anda klik Aktifkan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={submitNewRule} className="grid gap-3 sm:grid-cols-5 sm:items-end">
                                <div className="space-y-1.5">
                                    <Label htmlFor="rule_code">Kode Aturan</Label>
                                    <Input
                                        id="rule_code"
                                        className="h-10 rounded-xl"
                                        value={ruleForm.data.code}
                                        onChange={(e) => ruleForm.setData('code', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="demand_multiplier">Pengali Permintaan</Label>
                                    <Input
                                        id="demand_multiplier"
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        className="h-10 rounded-xl tabular-nums"
                                        value={ruleForm.data.demand_multiplier}
                                        onChange={(e) => ruleForm.setData('demand_multiplier', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="season_from">Musim Mulai (BB-TT)</Label>
                                    <Input
                                        id="season_from"
                                        placeholder="12-20"
                                        className="h-10 rounded-xl"
                                        value={ruleForm.data.season_from}
                                        onChange={(e) => ruleForm.setData('season_from', e.target.value)}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="season_to">Musim Selesai (BB-TT)</Label>
                                    <Input
                                        id="season_to"
                                        placeholder="01-05"
                                        className="h-10 rounded-xl"
                                        value={ruleForm.data.season_to}
                                        onChange={(e) => ruleForm.setData('season_to', e.target.value)}
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <div className="flex-1 space-y-1.5">
                                        <Label htmlFor="season_multiplier">Pengali Musim</Label>
                                        <Input
                                            id="season_multiplier"
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            placeholder="1.25"
                                            className="h-10 rounded-xl tabular-nums"
                                            value={ruleForm.data.season_multiplier}
                                            onChange={(e) => ruleForm.setData('season_multiplier', e.target.value)}
                                        />
                                    </div>
                                    <Button type="submit" className="h-10 self-end rounded-xl" disabled={ruleForm.processing}>
                                        Simpan Draf
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Tag className="size-4" />
                            Voucher &amp; Kode Promo Pelanggan
                        </CardTitle>
                        <CardDescription>
                            Kelola kode promo yang dapat digunakan pelanggan langsung di halaman pemesanan mobil.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {canManageRules && (
                            <form onSubmit={submitVoucher} className="bg-muted/35 grid gap-3 rounded-xl border p-3.5 sm:grid-cols-6 sm:items-end">
                                <div className="space-y-1.5">
                                    <Label htmlFor="v_code">Kode Promo</Label>
                                    <Input
                                        id="v_code"
                                        className="h-9 rounded-xl uppercase"
                                        placeholder="LIBURAN15"
                                        value={voucherForm.data.code}
                                        onChange={(e) => voucherForm.setData('code', e.target.value.toUpperCase())}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="v_name">Nama Promo</Label>
                                    <Input
                                        id="v_name"
                                        className="h-9 rounded-xl"
                                        placeholder="Diskon Akhir Pekan 15%"
                                        value={voucherForm.data.name}
                                        onChange={(e) => voucherForm.setData('name', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="v_type">Tipe</Label>
                                    <select
                                        id="v_type"
                                        className="border-input bg-background h-9 w-full rounded-xl border px-3 text-xs"
                                        value={voucherForm.data.discount_type}
                                        onChange={(e) => voucherForm.setData('discount_type', e.target.value)}
                                    >
                                        <option value="percent">Persen (%)</option>
                                        <option value="fixed">Nominal (Rp)</option>
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="v_val">Nilai Diskon</Label>
                                    <Input
                                        id="v_val"
                                        type="number"
                                        min="1"
                                        className="h-9 rounded-xl tabular-nums"
                                        value={voucherForm.data.discount_value}
                                        onChange={(e) => voucherForm.setData('discount_value', e.target.value)}
                                        required
                                    />
                                </div>
                                <Button type="submit" size="sm" className="h-9 rounded-xl" disabled={voucherForm.processing}>
                                    Tambah Voucher
                                </Button>
                            </form>
                        )}

                        {vouchers.length === 0 ? (
                            <p className="text-muted-foreground text-sm">Belum ada kode promo yang dibuat.</p>
                        ) : (
                            <div className="grid gap-2.5 sm:grid-cols-2">
                                {vouchers.map((v) => (
                                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3.5 text-xs">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono text-sm font-bold">{v.code}</span>
                                                <StatusBadge status={v.is_active ? 'active' : 'inactive'} />
                                            </div>
                                            <div className="font-medium">{v.name}</div>
                                            <div className="text-muted-foreground">
                                                Potongan:{' '}
                                                <strong>
                                                    {v.discount_type === 'percent'
                                                        ? `${v.discount_value}%`
                                                        : `Rp ${v.discount_value.toLocaleString('id-ID')}`}
                                                </strong>{' '}
                                                • Min. {v.min_days} hari • Terpakai {v.used_count}
                                                {v.quota ? `/${v.quota}` : ''}
                                            </div>
                                        </div>
                                        {canManageRules && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="rounded-xl"
                                                onClick={() => router.post(`/pricing/vouchers/${v.id}/toggle`)}
                                            >
                                                {v.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </PageShell>
        </AppLayout>
    );
}
