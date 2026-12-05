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

interface OptionItem {
    id: number;
    name: string;
    base_daily_rate?: string | number;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Armada', href: '/fleet/vehicles' },
    { title: 'Tambah Kendaraan', href: '/fleet/vehicles/create' },
];

export default function FleetVehiclesCreate({
    branches,
    categories,
    conditions,
}: {
    branches: OptionItem[];
    categories: OptionItem[];
    conditions: { value: string; label: string }[];
}) {
    const { data, setData, post, processing, errors } = useForm({
        vehicle_code: '',
        plate_number: '',
        vehicle_category_id: categories[0] ? String(categories[0].id) : '',
        branch_id: branches[0] ? String(branches[0].id) : '',
        brand: '',
        model: '',
        year: String(new Date().getFullYear()),
        type: categories[0]?.name ?? 'MPV',
        transmission: 'automatic',
        seat_capacity: '7',
        color: '',
        daily_rate: '',
        condition: conditions[0]?.value ?? 'good',
        odometer_km: '0',
        current_location: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/fleet/vehicles');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Tambah Kendaraan" />
            <PageShell>
                <PageHeader title="Tambah Kendaraan Baru" description="Daftarkan unit armada baru ke cabang yang Anda kelola." />

                <Card className="max-w-3xl">
                    <CardHeader>
                        <CardTitle className="text-base">Informasi Kendaraan</CardTitle>
                        <CardDescription>Kode unit dan nomor plat harus unik. Kosongkan tarif harian untuk memakai tarif kategori.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="vehicle_code">Kode Kendaraan</Label>
                                    <Input
                                        id="vehicle_code"
                                        value={data.vehicle_code}
                                        onChange={(e) => setData('vehicle_code', e.target.value)}
                                        placeholder="MKS-0005"
                                        required
                                    />
                                    <InputError message={errors.vehicle_code} />
                                </div>
                                <div>
                                    <Label htmlFor="plate_number">Nomor Plat</Label>
                                    <Input
                                        id="plate_number"
                                        value={data.plate_number}
                                        onChange={(e) => setData('plate_number', e.target.value)}
                                        placeholder="DD1234XY"
                                        required
                                    />
                                    <InputError message={errors.plate_number} />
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
                                    <InputError message={errors.branch_id} />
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
                                    <InputError message={errors.vehicle_category_id} />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <Label htmlFor="brand">Merek</Label>
                                    <Input id="brand" value={data.brand} onChange={(e) => setData('brand', e.target.value)} required />
                                    <InputError message={errors.brand} />
                                </div>
                                <div>
                                    <Label htmlFor="model">Model</Label>
                                    <Input id="model" value={data.model} onChange={(e) => setData('model', e.target.value)} required />
                                    <InputError message={errors.model} />
                                </div>
                                <div>
                                    <Label htmlFor="year">Tahun</Label>
                                    <Input id="year" type="number" value={data.year} onChange={(e) => setData('year', e.target.value)} required />
                                    <InputError message={errors.year} />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <Label htmlFor="type">Tipe Bodi</Label>
                                    <Input id="type" value={data.type} onChange={(e) => setData('type', e.target.value)} required />
                                    <InputError message={errors.type} />
                                </div>
                                <div>
                                    <Label>Transmisi</Label>
                                    <Select value={data.transmission} onValueChange={(v) => setData('transmission', v)}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="automatic">Automatic</SelectItem>
                                            <SelectItem value="manual">Manual</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label htmlFor="odometer_km">Odometer (km)</Label>
                                    <Input id="odometer_km" type="number" min={0} value={data.odometer_km} onChange={(e) => setData('odometer_km', e.target.value)} />
                                    <InputError message={errors.odometer_km} />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <Label>Kondisi Awal</Label>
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
                                    <Label htmlFor="daily_rate">Tarif Harian Khusus (Opsional)</Label>
                                    <Input id="daily_rate" type="number" min={1} value={data.daily_rate} onChange={(e) => setData('daily_rate', e.target.value)} />
                                    <InputError message={errors.daily_rate} />
                                </div>
                                <div>
                                    <Label htmlFor="color">Warna</Label>
                                    <Input id="color" value={data.color} onChange={(e) => setData('color', e.target.value)} />
                                </div>
                            </div>

                            <div className="flex gap-2 pt-2">
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Menyimpan...' : 'Simpan Kendaraan'}
                                </Button>
                                <Button type="button" variant="outline" asChild>
                                    <Link href="/fleet/vehicles">Batal</Link>
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </PageShell>
        </AppLayout>
    );
}
