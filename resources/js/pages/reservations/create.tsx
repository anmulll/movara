import InputError from '@/components/input-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BranchSummary, type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { Info } from 'lucide-react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Reservasi', href: '/reservations' },
    { title: 'Buat Booking', href: '/reservations/create' },
];

export default function ReservationsCreate({ branches }: { branches: BranchSummary[] }) {
    const defaultStart = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
    const defaultEnd = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16);

    const { data, setData, post, processing, errors } = useForm({
        customer_id: '1',
        vehicle_id: '10',
        branch_id: branches[0] ? String(branches[0].id) : '',
        return_branch_id: branches[0] ? String(branches[0].id) : '',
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
            <div className="flex flex-1 flex-col gap-4 p-4">
                <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription>
                        Tabel master <code>customers</code> (Caca) dan <code>vehicles</code> (Yusuf) belum terintegrasi, sehingga Customer ID
                        &amp; Vehicle ID masih diisi manual untuk pengujian. Pengecekan bentrok jadwal &amp; penguncian kendaraan tetap aktif.
                    </AlertDescription>
                </Alert>

                <Card className="max-w-2xl">
                    <CardHeader>
                        <CardTitle>Buat Reservasi Baru</CardTitle>
                        <CardDescription>Sistem akan memvalidasi periode dan mencegah double booking pada kendaraan yang sama.</CardDescription>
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
                                    <Label htmlFor="customer_id">Customer ID (Sementara)</Label>
                                    <Input
                                        id="customer_id"
                                        type="number"
                                        min={1}
                                        value={data.customer_id}
                                        onChange={(e) => setData('customer_id', e.target.value)}
                                        required
                                    />
                                    <InputError message={errors.customer_id} />
                                </div>
                                <div>
                                    <Label htmlFor="vehicle_id">Vehicle ID (Sementara)</Label>
                                    <Input
                                        id="vehicle_id"
                                        type="number"
                                        min={1}
                                        value={data.vehicle_id}
                                        onChange={(e) => setData('vehicle_id', e.target.value)}
                                        required
                                    />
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
                                <Button type="submit" disabled={processing || branches.length === 0}>
                                    {processing ? 'Menyimpan...' : 'Simpan Booking'}
                                </Button>
                                <Button type="button" variant="outline" asChild>
                                    <Link href="/reservations">Batal</Link>
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
