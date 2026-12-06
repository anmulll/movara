import InputError from '@/components/input-error';
import { PageHeader, PageShell } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';

interface VehicleEditData {
    id: number;
    vehicle_code: string;
    plate_number: string;
    vehicle_category_id: number;
    branch_id: number;
    brand: string;
    model: string;
    year: number;
    type: string;
    transmission: string | null;
    seat_capacity: number | null;
    color: string | null;
    daily_rate: string | null;
    condition: string;
    odometer_km: number;
    current_location: string | null;
}

interface OptionItem {
    id: number;
    name: string;
}

export default function FleetVehiclesEdit({
    vehicle,
    branches,
    categories,
    conditions,
}: {
    vehicle: VehicleEditData;
    branches: OptionItem[];
    categories: OptionItem[];
    conditions: { value: string; label: string }[];
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Armada', href: '/fleet/vehicles' },
        { title: vehicle.vehicle_code, href: `/fleet/vehicles/${vehicle.id}` },
        { title: 'Edit', href: `/fleet/vehicles/${vehicle.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm({
        plate_number: vehicle.plate_number,
        vehicle_category_id: String(vehicle.vehicle_category_id),
        branch_id: String(vehicle.branch_id),
        brand: vehicle.brand,
        model: vehicle.model,
        year: String(vehicle.year),
        type: vehicle.type,
        transmission: vehicle.transmission ?? 'automatic',
        seat_capacity: vehicle.seat_capacity ? String(vehicle.seat_capacity) : '',
        color: vehicle.color ?? '',
        daily_rate: vehicle.daily_rate ? String(vehicle.daily_rate) : '',
        condition: vehicle.condition,
        odometer_km: String(vehicle.odometer_km),
        current_location: vehicle.current_location ?? '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/fleet/vehicles/${vehicle.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${vehicle.vehicle_code}`} />
            <PageShell>
                <PageHeader title={`Edit Kendaraan ${vehicle.vehicle_code}`} description="Perbarui spesifikasi, tarif, kondisi, dan odometer kendaraan." />

                <Card className="max-w-3xl">
                    <CardHeader>
                        <CardTitle className="text-base">Data Kendaraan</CardTitle>
                        <CardDescription>Odometer tidak dapat diturunkan dari nilai sebelumnya.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="plate_number">Nomor Plat</Label>
                                    <Input id="plate_number" value={data.plate_number} onChange={(e) => setData('plate_number', e.target.value)} required />
                                    <InputError message={errors.plate_number} />
                                </div>
                                <div>
                                    <Label htmlFor="odometer_km">Odometer (km)</Label>
                                    <Input id="odometer_km" type="number" min={vehicle.odometer_km} value={data.odometer_km} onChange={(e) => setData('odometer_km', e.target.value)} required />
                                    <InputError message={errors.odometer_km} />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label>Cabang</Label>
                                    <Select value={data.branch_id} onValueChange={(v) => setData('branch_id', v)}>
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
                                <div>
                                    <Label>Kategori</Label>
                                    <Select value={data.vehicle_category_id} onValueChange={(v) => setData('vehicle_category_id', v)}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {categories.map((c) => (
                                                <SelectItem key={c.id} value={String(c.id)}>
                                                    {c.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <Label htmlFor="brand">Merek</Label>
                                    <Input id="brand" value={data.brand} onChange={(e) => setData('brand', e.target.value)} required />
                                </div>
                                <div>
                                    <Label htmlFor="model">Model</Label>
                                    <Input id="model" value={data.model} onChange={(e) => setData('model', e.target.value)} required />
                                </div>
                                <div>
                                    <Label htmlFor="year">Tahun</Label>
                                    <Input id="year" type="number" value={data.year} onChange={(e) => setData('year', e.target.value)} required />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <Label>Kondisi</Label>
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
                                    <Label htmlFor="daily_rate">Tarif Harian Khusus</Label>
                                    <Input id="daily_rate" type="number" min={1} value={data.daily_rate} onChange={(e) => setData('daily_rate', e.target.value)} />
                                </div>
                                <div>
                                    <Label htmlFor="current_location">Lokasi Saat Ini</Label>
                                    <Input id="current_location" value={data.current_location} onChange={(e) => setData('current_location', e.target.value)} />
                                </div>
                            </div>

                            <div className="flex gap-2 pt-2">
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </Button>
                                <Button type="button" variant="outline" asChild>
                                    <Link href={`/fleet/vehicles/${vehicle.id}`}>Batal</Link>
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </PageShell>
        </AppLayout>
    );
}
