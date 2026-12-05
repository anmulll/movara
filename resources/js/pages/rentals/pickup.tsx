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

export default function RentalsPickup({
    reservation,
    vehicle,
    conditions,
}: {
    reservation: { id: number; booking_code: string; start_at: string; end_at: string; status: string };
    vehicle: { id: number; vehicle_code: string; plate_number: string; brand: string; model: string; odometer_km: number; condition: string } | null;
    conditions: { value: string; label: string }[];
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Reservasi', href: '/reservations' },
        { title: `Pickup ${reservation.booking_code}`, href: `/reservations/${reservation.id}/pickup` },
    ];

    const { data, setData, post, processing, errors } = useForm<{
        odometer_km: string;
        condition: string;
        fuel_level_percent: string;
        notes: string;
        photos: File[];
    }>({
        odometer_km: vehicle ? String(vehicle.odometer_km) : '0',
        condition: vehicle?.condition ?? conditions[0]?.value ?? 'good',
        fuel_level_percent: '100',
        notes: '',
        photos: [],
    });

    const formErrors = errors as Record<string, string | undefined>;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(`/reservations/${reservation.id}/pickup`, { forceFormData: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Pickup ${reservation.booking_code}`} />
            <PageShell>
                <PageHeader
                    title={`Pickup Kendaraan — ${reservation.booking_code}`}
                    description={vehicle ? `${vehicle.brand} ${vehicle.model} (${vehicle.vehicle_code} • ${vehicle.plate_number})` : 'Serah terima kendaraan'}
                />

                <FlashBanner />

                <Card className="max-w-2xl">
                    <CardHeader>
                        <CardTitle className="text-base">Inspeksi Awal & Dokumentasi Pickup</CardTitle>
                        <CardDescription>Wajib mengunggah minimal 1 foto kondisi kendaraan sebelum menyerahkan kunci.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-4">
                            {formErrors.rental && (
                                <Alert variant="destructive">
                                    <AlertDescription>{formErrors.rental}</AlertDescription>
                                </Alert>
                            )}

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <Label htmlFor="odometer_km">Odometer Awal (km)</Label>
                                    <Input
                                        id="odometer_km"
                                        type="number"
                                        min={vehicle?.odometer_km ?? 0}
                                        value={data.odometer_km}
                                        onChange={(e) => setData('odometer_km', e.target.value)}
                                        required
                                    />
                                    <InputError message={errors.odometer_km} />
                                </div>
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
                                    <InputError message={errors.condition} />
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
                                    <InputError message={errors.fuel_level_percent} />
                                </div>
                            </div>

                            <div>
                                <Label htmlFor="photos">Foto Kondisi Kendaraan (min. 1 foto)</Label>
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
                                <Label htmlFor="notes">Catatan</Label>
                                <Input id="notes" value={data.notes} onChange={(e) => setData('notes', e.target.value)} placeholder="Opsional" />
                            </div>

                            <div className="flex gap-2">
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Memproses...' : 'Mulai Rental (Pickup)'}
                                </Button>
                                <Button type="button" variant="outline" asChild>
                                    <Link href="/reservations">Batal</Link>
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </PageShell>
        </AppLayout>
    );
}
