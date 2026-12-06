import { FlashBanner } from '@/components/flash-banner';
import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatPricingCode, formatStatusLabel } from '@/lib/labels';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { ShieldAlert } from 'lucide-react';
import { useState } from 'react';

interface RiskFactorItem {
    factor_code: string;
    weight: string;
    normalized_score: string;
    weighted_score: string;
    available: boolean;
}

interface RiskAssessmentItem {
    id: number;
    customer_id: number;
    reservation_id: number | null;
    score: number;
    risk_level: string;
    action: string;
    status: string;
    assessed_at: string;
    factors: RiskFactorItem[];
    reviews: { decision: string; reason: string; reviewed_at: string }[];
}

interface RiskRuleSetItem {
    id: number;
    code: string;
    version: number;
    is_active: boolean;
    factors_json: { code: string; weight: number }[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Keamanan & Risiko', href: '/risk' },
];

const FACTOR_LABELS: Record<string, string> = {
    multiple_rental_pattern: 'Pola Sewa Ganda',
    identity_inconsistency: 'Inkonsistensi Identitas',
    late_return_history: 'Riwayat Terlambat',
    damage_history: 'Riwayat Kerusakan',
    suspicious_payment: 'Pembayaran Mencurigakan',
};

function factorLabel(code: string): string {
    return FACTOR_LABELS[code] ?? code;
}

export default function RiskIndex({
    assessments,
    ruleSets,
    customers = [],
    canReview,
    canManageRules,
}: {
    assessments: RiskAssessmentItem[];
    ruleSets: RiskRuleSetItem[];
    customers?: { id: number; label: string }[];
    canReview: boolean;
    canManageRules: boolean;
}) {
    const [reviewTarget, setReviewTarget] = useState<RiskAssessmentItem | null>(null);
    const reviewForm = useForm({
        decision: 'approve',
        reason: '',
    });
    const simForm = useForm({
        customer_id: customers[0] ? String(customers[0].id) : '',
        multiple_rental_pattern: '80',
        identity_inconsistency: '90',
        late_return_history: '50',
        damage_history: '20',
        suspicious_payment: '70',
    });

    const submitSimulate = (e: React.FormEvent) => {
        e.preventDefault();
        simForm.post('/risk/simulate');
    };

    const submitReview = (e: React.FormEvent) => {
        e.preventDefault();
        if (!reviewTarget) return;
        reviewForm.post(`/risk/${reviewTarget.id}/review`, {
            onSuccess: () => {
                setReviewTarget(null);
                reviewForm.reset();
            },
        });
    };

    const pendingReviewCount = assessments.filter((a) => a.status === 'pending_review').length;
    const highCriticalCount = assessments.filter((a) => a.risk_level === 'HIGH' || a.risk_level === 'CRITICAL').length;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Keamanan & Risiko" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Keamanan & Pemeriksaan Risiko"
                    description="Pemantauan skor keamanan transaksi dan tinjauan manual untuk transaksi berisiko tinggi."
                    badge={pendingReviewCount > 0 ? <StatusBadge status="pending_review" label={`${pendingReviewCount} Perlu Ditinjau`} /> : undefined}
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Pemeriksaan" value={assessments.length} icon={ShieldAlert} />
                    <StatCard label="Menunggu Tinjauan" value={pendingReviewCount} />
                    <StatCard label="Risiko Tinggi & Kritis" value={highCriticalCount} />
                </div>

                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-base">Simulasi Pemeriksaan Risiko</CardTitle>
                        <CardDescription>
                            Uji perhitungan skor risiko dengan bobot aktif (25/30/15/15/15) menggunakan nilai contoh (0–100).
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submitSimulate} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7 lg:items-end">
                            <div className="space-y-1.5">
                                <Label htmlFor="sim_customer">Pelanggan</Label>
                                {customers.length > 0 ? (
                                    <Select value={simForm.data.customer_id} onValueChange={(v) => simForm.setData('customer_id', v)}>
                                        <SelectTrigger id="sim_customer" className="h-10 rounded-xl">
                                            <SelectValue placeholder="Pilih pelanggan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {customers.map((c) => (
                                                <SelectItem key={c.id} value={String(c.id)}>
                                                    {c.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                ) : (
                                    <Input
                                        id="sim_customer"
                                        type="number"
                                        min={1}
                                        className="h-10 rounded-xl"
                                        value={simForm.data.customer_id}
                                        onChange={(e) => simForm.setData('customer_id', e.target.value)}
                                    />
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="f_multi">Sewa Ganda (25%)</Label>
                                <Input
                                    id="f_multi"
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="h-10 rounded-xl tabular-nums"
                                    value={simForm.data.multiple_rental_pattern}
                                    onChange={(e) => simForm.setData('multiple_rental_pattern', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="f_id">Identitas (30%)</Label>
                                <Input
                                    id="f_id"
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="h-10 rounded-xl tabular-nums"
                                    value={simForm.data.identity_inconsistency}
                                    onChange={(e) => simForm.setData('identity_inconsistency', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="f_late">Terlambat (15%)</Label>
                                <Input
                                    id="f_late"
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="h-10 rounded-xl tabular-nums"
                                    value={simForm.data.late_return_history}
                                    onChange={(e) => simForm.setData('late_return_history', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="f_dmg">Kerusakan (15%)</Label>
                                <Input
                                    id="f_dmg"
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="h-10 rounded-xl tabular-nums"
                                    value={simForm.data.damage_history}
                                    onChange={(e) => simForm.setData('damage_history', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="f_pay">Pembayaran (15%)</Label>
                                <Input
                                    id="f_pay"
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="h-10 rounded-xl tabular-nums"
                                    value={simForm.data.suspicious_payment}
                                    onChange={(e) => simForm.setData('suspicious_payment', e.target.value)}
                                />
                            </div>
                            <Button type="submit" className="h-10 rounded-xl" disabled={simForm.processing}>
                                {simForm.processing ? 'Menilai...' : 'Hitung Risiko'}
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <div className="grid gap-4 lg:grid-cols-3">
                    <div className="space-y-3 lg:col-span-2">
                        {assessments.length === 0 ? (
                            <Card className="rounded-2xl">
                                <CardHeader className="items-center text-center">
                                    <ShieldAlert className="text-muted-foreground mb-2 h-8 w-8" />
                                    <CardTitle className="text-base">Belum ada hasil pemeriksaan risiko</CardTitle>
                                    <CardDescription>
                                        Hasil pemeriksaan akan muncul setelah transaksi dinilai dengan aturan risiko yang aktif.
                                    </CardDescription>
                                </CardHeader>
                            </Card>
                        ) : (
                            assessments.map((a) => {
                                const barColor =
                                    a.risk_level === 'CRITICAL' || a.risk_level === 'HIGH'
                                        ? 'bg-rose-500'
                                        : a.risk_level === 'MEDIUM'
                                          ? 'bg-amber-500'
                                          : 'bg-emerald-500';
                                return (
                                    <Card key={a.id} className="interactive-card rounded-2xl">
                                        <CardHeader className="pb-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <CardTitle className="text-base tabular-nums">
                                                        Pemeriksaan #{a.id} — Skor {a.score}/100
                                                    </CardTitle>
                                                    <StatusBadge status={a.risk_level} />
                                                    <StatusBadge status={a.status} />
                                                </div>
                                                <span className="text-muted-foreground text-xs">{a.assessed_at}</span>
                                            </div>
                                            <CardDescription>
                                                Pelanggan #{a.customer_id}
                                                {a.reservation_id ? ` • Pesanan #${a.reservation_id}` : ''} • Rekomendasi:{' '}
                                                {formatStatusLabel(a.action)}
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-3 text-xs">
                                            <div className="space-y-1">
                                                <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
                                                    <div
                                                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                                                        style={{ width: `${Math.min(100, Math.max(4, a.score))}%` }}
                                                    />
                                                </div>
                                                <div className="text-muted-foreground flex justify-between text-[10px]">
                                                    <span>0 (Rendah)</span>
                                                    <span>31 (Sedang)</span>
                                                    <span>61 (Tinggi)</span>
                                                    <span>81–100 (Kritis)</span>
                                                </div>
                                            </div>

                                            <div className="grid gap-1.5 sm:grid-cols-2">
                                                {a.factors.map((f) => (
                                                    <div key={f.factor_code} className="bg-muted/50 flex justify-between rounded-lg border px-2.5 py-1.5">
                                                        <span>
                                                            {factorLabel(f.factor_code)} ({f.weight}%)
                                                            {!f.available && ' [belum ada data]'}
                                                        </span>
                                                        <span className="font-semibold tabular-nums">{f.weighted_score}</span>
                                                    </div>
                                                ))}
                                            </div>

                                            {a.reviews.length > 0 && (
                                                <div className="border-t pt-2">
                                                    {a.reviews.map((rv, i) => (
                                                        <div key={i}>
                                                            <strong>Tinjauan ({rv.decision === 'approve' ? 'Disetujui' : 'Ditolak'}):</strong>{' '}
                                                            {rv.reason} ({rv.reviewed_at})
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {canReview && a.status === 'pending_review' && (
                                                <Button
                                                    size="sm"
                                                    className="rounded-xl"
                                                    onClick={() => {
                                                        setReviewTarget(a);
                                                        reviewForm.setData({ decision: 'approve', reason: '' });
                                                    }}
                                                >
                                                    Tinjau Sekarang
                                                </Button>
                                            )}
                                        </CardContent>
                                    </Card>
                                );
                            })
                        )}
                    </div>

                    <Card className="h-fit rounded-2xl">
                        <CardHeader>
                            <CardTitle className="text-base">Aturan Penilaian Risiko</CardTitle>
                            <CardDescription>Total bobot faktor wajib 100% sebelum diaktifkan.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-xs">
                            {ruleSets.map((r) => (
                                <div key={r.id} className="space-y-2 rounded-xl border p-3">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-medium">
                                            {formatPricingCode(r.code)} — Versi {r.version}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <Badge variant={r.is_active ? 'default' : 'secondary'}>
                                                {r.is_active ? 'Aktif' : 'Draf'}
                                            </Badge>
                                            {!r.is_active && canManageRules && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="rounded-xl"
                                                    onClick={() => router.post(`/risk/rules/${r.id}/approve`)}
                                                >
                                                    Aktifkan
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        {r.factors_json.map((f) => (
                                            <div key={f.code} className="flex justify-between">
                                                <span>{factorLabel(f.code)}</span>
                                                <span className="tabular-nums">{f.weight}%</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>

                <Dialog open={reviewTarget !== null} onOpenChange={(o) => !o && setReviewTarget(null)}>
                    <DialogContent className="rounded-2xl">
                        <DialogHeader>
                            <DialogTitle>Tinjauan Risiko #{reviewTarget?.id}</DialogTitle>
                            <DialogDescription>
                                Skor: {reviewTarget?.score}/100. Alasan wajib diisi untuk pencatatan riwayat keputusan.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitReview} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label>Keputusan</Label>
                                <Select value={reviewForm.data.decision} onValueChange={(v) => reviewForm.setData('decision', v)}>
                                    <SelectTrigger className="h-10 rounded-xl">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="approve">Setujui (Loloskan Transaksi)</SelectItem>
                                        <SelectItem value="reject">Tolak Transaksi</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="reason">Alasan Tinjauan</Label>
                                <Input
                                    id="reason"
                                    className="h-10 rounded-xl"
                                    value={reviewForm.data.reason}
                                    onChange={(e) => reviewForm.setData('reason', e.target.value)}
                                    placeholder="Tuliskan alasan keputusan..."
                                    required
                                />
                            </div>
                            <DialogFooter className="gap-2">
                                <Button type="button" variant="outline" className="rounded-xl" onClick={() => setReviewTarget(null)}>
                                    Batal
                                </Button>
                                <Button type="submit" className="rounded-xl" disabled={reviewForm.processing}>
                                    {reviewForm.processing ? 'Menyimpan...' : 'Simpan Keputusan'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </AppLayout>
    );
}
