import { FlashBanner } from '@/components/flash-banner';
import InputError from '@/components/input-error';
import { PageHeader, PageShell } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';

export default function RentalsReturn({
    rental,
    isLate,
    conditions,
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
    branches: { id: number; name: string }[];
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Transaksi Rental', href: '/rentals' },
        { title: rental.rental_code, href: `/rentals/${rental.id}` },
        { title: 'Pengembalian', href: `/rentals/${rental.id}/return` },
    ];

    const { data, setData, post, processing, errors } = useForm<{
        odometer_km: string;
        condition: string;
        fuel_level_percent: string;
        return_branch_id: string;
        notes: string;
        photos: File[];
    }>({
        odometer_km: String(rental.start_odometer_km),
        condition: conditions[0]?.value ?? 'good',
        fuel_level_percent: '100',
        return_branch_id: String(rental.branch_id),
        notes: '',
        photos: [],
    });

    const formErrors = errors as Record<string, string | undefined>;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(`/rentals/${rental.id}/return`, { forceFormData: true });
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

                <Card className="max-w-2xl">
                    <CardHeader>
                        <CardTitle className="text-base">Inspeksi Pengembalian</CardTitle>
                        <CardDescription>
                            Odometer awal: {rental.start_odometer_km.toLocaleString('id-ID')} km. Wajib unggah minimal 1 foto kondisi saat kembali.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-4">
                            {formErrors.rental && (
                                <Alert variant="destructive">
                                    <AlertDescription>{formErrors.rental}</AlertDescription>
                                </Alert>
                            )}

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="odometer_km">Odometer Akhir (km)</Label>
                                    <Input
                                        id="odometer_km"
                                        type="number"
                                        min={rental.start_odometer_km}
                                        value={data.odometer_km}
                                        onChange={(e) => setData('odometer_km', e.target.value)}
                                        required
                                    />
                                    <InputError message={errors.odometer_km} />
                                </div>
                                <div>
                                    <Label>Cabang Pengembalian</Label>
                                    <Select value={data.return_branch_id} onValueChange={(v) => setData('return_branch_id', v)}>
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
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label>Kondisi Kendaraan</Label>
                                    <Select value={data.condition} onValueChange={(v) => setData('condition', v)}>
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
                                </div>
                                <div>
                                    <Label htmlFor="fuel">BBM (%)</Label>
                                    <Input
                                        id="fuel"
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={data.fuel_level_percent}
                                        onChange={(e) => setData('fuel_level_percent', e.target.value)}
                                    />
                                </div>
                            </div>

                            <div>
                                <Label htmlFor="photos">Foto Kondisi Pengembalian (min. 1 foto)</Label>
                                <Input
                                    id="photos"
                                    type="file"
                                    multiple
                                    accept=".jpg,.jpeg,.png,.webp"
                                    onChange={(e) => setData('photos', Array.from(e.target.files ?? []))}
                                    required
                                />
                                <InputError message={errors.photos} />
                            </div>

                            <div>
                                <Label htmlFor="notes">Catatan Pengembalian</Label>
                                <Input id="notes" value={data.notes} onChange={(e) => setData('notes', e.target.value)} placeholder="Opsional" />
                            </div>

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
