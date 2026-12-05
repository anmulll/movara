import { FlashBanner } from '@/components/flash-banner';
import InputError from '@/components/input-error';
import { PageHeader, PageShell } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface DamageDraft {
    severity: string;
    part: string;
    description: string;
    estimated_cost: string;
    charge: boolean;
}

interface ChargeDraft {
    type: string;
    description: string;
    amount: string;
}

export default function RentalsReturn({
    rental,
    isLate,
    conditions,
    severities = [],
    chargeTypes = [],
    branches,
}: {
    rental: {
        id: number;
        rental_code: string;
        start_odometer_km: number;
        branch_id: number;
        vehicle?: { vehicle_code: string; plate_number: string; brand: string; model: string } | null;
    };
    isLate: boolean;
    conditions: { value: string; label: string }[];
    severities?: { value: string; label: string }[];
    chargeTypes?: { value: string; label: string }[];
    branches: { id: number; name: string }[];
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Transaksi Rental', href: '/rentals' },
        { title: rental.rental_code, href: `/rentals/${rental.id}` },
        { title: 'Pengembalian', href: `/rentals/${rental.id}/return` },
    ];

    const pageErrors = (usePage().props.errors ?? {}) as Record<string, string | undefined>;
    const [odometerKm, setOdometerKm] = useState(String(rental.start_odometer_km));
    const [condition, setCondition] = useState(conditions[0]?.value ?? 'good');
    const [fuelLevel, setFuelLevel] = useState('100');
    const [returnBranchId, setReturnBranchId] = useState(String(rental.branch_id));
    const [notes, setNotes] = useState('');
    const [photos, setPhotos] = useState<File[]>([]);
    const [damages, setDamages] = useState<DamageDraft[]>([]);
    const [charges, setCharges] = useState<ChargeDraft[]>([]);
    const [processing, setProcessing] = useState(false);

    const addDamage = () => {
        setDamages((prev) => [
            ...prev,
            {
                severity: severities[0]?.value ?? 'minor',
                part: '',
                description: '',
                estimated_cost: '',
                charge: true,
            },
        ]);
    };

    const updateDamage = (index: number, patch: Partial<DamageDraft>) => {
        setDamages((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
    };

    const removeDamage = (index: number) => {
        setDamages((prev) => prev.filter((_, idx) => idx !== index));
    };

    const addCharge = () => {
        setCharges((prev) => [
            ...prev,
            {
                type: chargeTypes[0]?.value ?? 'late_fee',
                description: '',
                amount: '',
            },
        ]);
    };

    const updateCharge = (index: number, patch: Partial<ChargeDraft>) => {
        setCharges((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
    };

    const removeCharge = (index: number) => {
        setCharges((prev) => prev.filter((_, idx) => idx !== index));
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);

        const payload: Record<string, unknown> = {
            odometer_km: odometerKm,
            condition,
            fuel_level_percent: fuelLevel,
            return_branch_id: returnBranchId,
            notes,
            photos,
        };

        if (damages.length > 0) {
            payload.damages = damages.map((d) => ({
                severity: d.severity,
                part: d.part || null,
                description: d.description,
                estimated_cost: d.estimated_cost !== '' ? d.estimated_cost : null,
                charge: d.charge ? 1 : 0,
            }));
        }

        if (charges.length > 0) {
            payload.charges = charges.map((c) => ({
                type: c.type,
                description: c.description,
                amount: c.amount,
            }));
        }

        router.post(`/rentals/${rental.id}/return`, payload as never, {
            forceFormData: true,
            onFinish: () => setProcessing(false),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Pengembalian ${rental.rental_code}`} />
            <PageShell>
                <PageHeader
                    title={`Pengembalian Kendaraan — ${rental.rental_code}`}
                    description={rental.vehicle ? `${rental.vehicle.brand} ${rental.vehicle.model} (${rental.vehicle.plate_number})` : ''}
                />

                <FlashBanner />

                {isLate && (
                    <Alert variant="destructive">
                        <AlertDescription>Kendaraan dikembalikan melewati jadwal selesai. Catat biaya keterlambatan jika diperlukan.</AlertDescription>
                    </Alert>
                )}

                <Card className="max-w-3xl">
                    <CardHeader>
                        <CardTitle className="text-base">Inspeksi Pengembalian</CardTitle>
                        <CardDescription>
                            Odometer awal: {rental.start_odometer_km.toLocaleString('id-ID')} km. Wajib unggah minimal 1 foto kondisi saat kembali.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-6">
                            {pageErrors.rental && (
                                <Alert variant="destructive">
                                    <AlertDescription>{pageErrors.rental}</AlertDescription>
                                </Alert>
                            )}

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="odometer_km">Odometer Akhir (km)</Label>
                                    <Input
                                        id="odometer_km"
                                        type="number"
                                        min={rental.start_odometer_km}
                                        value={odometerKm}
                                        onChange={(e) => setOdometerKm(e.target.value)}
                                        required
                                    />
                                    <InputError message={pageErrors.odometer_km} />
                                </div>
                                <div>
                                    <Label>Cabang Pengembalian</Label>
                                    <Select value={returnBranchId} onValueChange={setReturnBranchId}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {branches.map((b) => (
                                                <SelectItem key={b.id} value={String(b.id)}>
                                                    {b.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={pageErrors.return_branch_id} />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label>Kondisi Kendaraan</Label>
                                    <Select value={condition} onValueChange={setCondition}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {conditions.map((c) => (
                                                <SelectItem key={c.value} value={c.value}>
                                                    {c.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={pageErrors.condition} />
                                </div>
                                <div>
                                    <Label htmlFor="fuel">BBM (%)</Label>
                                    <Input
                                        id="fuel"
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={fuelLevel}
                                        onChange={(e) => setFuelLevel(e.target.value)}
                                    />
                                    <InputError message={pageErrors.fuel_level_percent} />
                                </div>
                            </div>

                            <div>
                                <Label htmlFor="photos">Foto Kondisi Pengembalian (min. 1 foto)</Label>
                                <Input
                                    id="photos"
                                    type="file"
                                    multiple
                                    accept=".jpg,.jpeg,.png,.webp"
                                    onChange={(e) => setPhotos(Array.from(e.target.files ?? []))}
                                    required
                                />
                                <InputError message={pageErrors.photos} />
                            </div>

                            <div>
                                <Label htmlFor="notes">Catatan Pengembalian</Label>
                                <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opsional" />
                            </div>

                            {severities.length > 0 && (
                                <div className="space-y-3 border-t pt-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="text-sm font-medium">Laporan Kerusakan (Opsional)</h3>
                                            <p className="text-muted-foreground text-xs">Tambahkan jika ditemukan kerusakan baru saat pengembalian.</p>
                                        </div>
                                        <Button type="button" size="sm" variant="outline" onClick={addDamage}>
                                            <Plus className="size-3.5" />
                                            Tambah Kerusakan
                                        </Button>
                                    </div>
                                    {damages.map((d, idx) => (
                                        <div key={idx} className="space-y-3 rounded-lg border p-3">
                                            <div className="grid gap-3 sm:grid-cols-3">
                                                <div>
                                                    <Label className="text-xs">Tingkat Kerusakan</Label>
                                                    <Select value={d.severity} onValueChange={(v) => updateDamage(idx, { severity: v })}>
                                                        <SelectTrigger>
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {severities.map((s) => (
                                                                <SelectItem key={s.value} value={s.value}>
                                                                    {s.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div>
                                                    <Label className="text-xs">Bagian</Label>
                                                    <Input
                                                        value={d.part}
                                                        onChange={(e) => updateDamage(idx, { part: e.target.value })}
                                                        placeholder="Contoh: Bumper depan"
                                                    />
                                                </div>
                                                <div>
                                                    <Label className="text-xs">Estimasi Biaya (IDR)</Label>
                                                    <Input
                                                        type="number"
                                                        min={0}
                                                        value={d.estimated_cost}
                                                        onChange={(e) => updateDamage(idx, { estimated_cost: e.target.value })}
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <Label className="text-xs">Deskripsi Kerusakan</Label>
                                                <Input
                                                    value={d.description}
                                                    onChange={(e) => updateDamage(idx, { description: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <label className="flex items-center gap-2 text-xs">
                                                    <Checkbox
                                                        checked={d.charge}
                                                        onCheckedChange={(checked) => updateDamage(idx, { charge: Boolean(checked) })}
                                                    />
                                                    Tagihkan estimasi biaya kerusakan ke pelanggan
                                                </label>
                                                <Button type="button" size="sm" variant="ghost" onClick={() => removeDamage(idx)}>
                                                    <Trash2 className="size-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {chargeTypes.length > 0 && (
                                <div className="space-y-3 border-t pt-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="text-sm font-medium">Biaya Tambahan / Denda (Opsional)</h3>
                                            <p className="text-muted-foreground text-xs">Catat denda keterlambatan, selisih BBM, atau biaya lainnya.</p>
                                        </div>
                                        <Button type="button" size="sm" variant="outline" onClick={addCharge}>
                                            <Plus className="size-3.5" />
                                            Tambah Biaya
                                        </Button>
                                    </div>
                                    {charges.map((c, idx) => (
                                        <div key={idx} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-7 sm:items-end">
                                            <div className="sm:col-span-2">
                                                <Label className="text-xs">Jenis Biaya</Label>
                                                <Select value={c.type} onValueChange={(v) => updateCharge(idx, { type: v })}>
                                                    <SelectTrigger>
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {chargeTypes.map((ct) => (
                                                            <SelectItem key={ct.value} value={ct.value}>
                                                                {ct.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <Label className="text-xs">Keterangan</Label>
                                                <Input
                                                    value={c.description}
                                                    onChange={(e) => updateCharge(idx, { description: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="sm:col-span-2">
                                                <Label className="text-xs">Nominal (IDR)</Label>
                                                <Input
                                                    type="number"
                                                    min={1}
                                                    value={c.amount}
                                                    onChange={(e) => updateCharge(idx, { amount: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <Button type="button" size="sm" variant="ghost" onClick={() => removeCharge(idx)}>
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="flex gap-2">
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Menyimpan...' : 'Simpan Pengembalian'}
                                </Button>
                                <Button type="button" variant="outline" asChild>
                                    <Link href={`/rentals/${rental.id}`}>Batal</Link>
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </PageShell>
        </AppLayout>
    );
}
