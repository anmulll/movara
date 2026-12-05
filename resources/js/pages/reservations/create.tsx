import InputError from '@/components/input-error';
import { PageHeader, PageShell } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BranchSummary, type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { AlertTriangle } from 'lucide-react';

interface OptionItem {
    id: number;
    label: string;
    branch_id?: number;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Reservasi', href: '/reservations' },
    { title: 'Buat Booking', href: '/reservations/create' },
];

export default function ReservationsCreate({
    branches,
    vehicles,
    customers,
    preselected,
}: {
    branches: BranchSummary[];
    vehicles: OptionItem[];
    customers: OptionItem[];
    preselected?: { vehicle_id?: string | null; branch_id?: string | null };
}) {
    const defaultStart = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
    const defaultEnd = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16);

    const initialVehicle =
        (preselected?.vehicle_id && vehicles.some((v) => String(v.id) === preselected.vehicle_id)
            ? preselected.vehicle_id
            : vehicles[0]
              ? String(vehicles[0].id)
              : '');
    const initialBranch =
        (preselected?.branch_id && branches.some((b) => String(b.id) === preselected.branch_id)
            ? preselected.branch_id
            : branches[0]
              ? String(branches[0].id)
              : '');

    const { data, setData, post, processing, errors } = useForm({
        customer_id: customers[0] ? String(customers[0].id) : '',
        vehicle_id: initialVehicle,
        branch_id: initialBranch,
        return_branch_id: initialBranch,
        start_at: defaultStart,
        end_at: defaultEnd,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/reservations');
    };

    const formErrors = errors as Record<string, string | undefined>;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Buat Booking" />
            <PageShell>
                <PageHeader
                    title="Buat Reservasi Baru"
                    description="Validasi kelayakan customer & kendaraan, cegah double booking, hitung harga otomatis, dan nilai risiko transaksi."
                />
                {(vehicles.length === 0 || customers.length === 0) && (
                    <Alert>
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                            {vehicles.length === 0 && 'Belum ada kendaraan operasional tersedia. '}
                            {customers.length === 0 && 'Profil customer belum tersedia atau belum terverifikasi.'}
                        </AlertDescription>
                    </Alert>
                )}

                <Card className="max-w-2xl">
                    <CardHeader>
                        <CardTitle>Buat Reservasi Baru</CardTitle>
                        <CardDescription>
                            Sistem akan memvalidasi kelayakan customer &amp; kendaraan, mencegah double booking, menghitung harga otomatis, dan
                            menilai risiko transaksi.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-4">
                            {formErrors.booking && (
                                <Alert variant="destructive">
                                    <AlertDescription>{formErrors.booking}</AlertDescription>
                                </Alert>
                            )}

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label>Customer</Label>
                                    <Select value={data.customer_id} onValueChange={(v) => setData('customer_id', v)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih customer" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {customers.map((c) => (
                                                <SelectItem key={c.id} value={String(c.id)}>
                                                    {c.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.customer_id} />
                                </div>
                                <div>
                                    <Label>Kendaraan</Label>
                                    <Select value={data.vehicle_id} onValueChange={(v) => setData('vehicle_id', v)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih kendaraan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {vehicles.map((v) => (
                                                <SelectItem key={v.id} value={String(v.id)}>
                                                    {v.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.vehicle_id} />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label>Cabang Pickup</Label>
                                    <Select value={data.branch_id} onValueChange={(v) => setData('branch_id', v)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih cabang" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {branches.map((b) => (
                                                <SelectItem key={b.id} value={String(b.id)}>
                                                    {b.code} — {b.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.branch_id} />
                                </div>
                                <div>
                                    <Label>Cabang Return</Label>
                                    <Select value={data.return_branch_id} onValueChange={(v) => setData('return_branch_id', v)}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih cabang" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {branches.map((b) => (
                                                <SelectItem key={b.id} value={String(b.id)}>
                                                    {b.code} — {b.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.return_branch_id} />
                                </div>
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="start_at">Waktu Mulai</Label>
                                    <Input
                                        id="start_at"
                                        type="datetime-local"
                                        value={data.start_at}
                                        onChange={(e) => setData('start_at', e.target.value)}
                                        required
                                    />
                                    <InputError message={errors.start_at} />
                                </div>
                                <div>
                                    <Label htmlFor="end_at">Waktu Selesai</Label>
                                    <Input
                                        id="end_at"
                                        type="datetime-local"
                                        value={data.end_at}
                                        onChange={(e) => setData('end_at', e.target.value)}
                                        required
                                    />
                                    <InputError message={errors.end_at} />
                                </div>
                            </div>

                            <div className="flex gap-2">
                                <Button type="submit" disabled={processing || branches.length === 0 || vehicles.length === 0 || customers.length === 0}>
                                    {processing ? 'Menyimpan...' : 'Simpan Booking'}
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
