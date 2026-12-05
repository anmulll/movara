import { FlashBanner } from '@/components/flash-banner';
import InputError from '@/components/input-error';
import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowLeft, Building2, Car, Gauge, History, Pencil, Trash2 } from 'lucide-react';

interface StatusHistoryItem {
    id: number;
    from_status: string | null;
    to_status: string;
    reason: string | null;
    created_at: string;
    changed_by?: { id: number; name: string } | null;
}

interface VehicleDetail {
    id: number;
    vehicle_code: string;
    plate_number: string;
    brand: string;
    model: string;
    year: number;
    type: string;
    transmission: string | null;
    seat_capacity: number | null;
    color: string | null;
    odometer_km: number;
    status: string;
    condition: string;
    current_location: string | null;
    category?: { id: number; name: string } | null;
    branch?: { id: number; name: string } | null;
    status_histories?: StatusHistoryItem[];
}

export default function FleetVehiclesShow({
    vehicle,
    effectiveDailyRate,
    statuses = [],
    can,
}: {
    vehicle: VehicleDetail;
    effectiveDailyRate: number | string;
    statuses?: { value: string; label: string }[];
    can: { update: boolean; delete: boolean; change_status?: boolean };
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Armada', href: '/fleet/vehicles' },
        { title: vehicle.vehicle_code, href: `/fleet/vehicles/${vehicle.id}` },
    ];

    const statusForm = useForm({
        status: statuses[0]?.value ?? vehicle.status,
        reason: '',
    });

    const handleDelete = () => {
        router.delete(`/fleet/vehicles/${vehicle.id}`);
    };

    const submitStatus = (e: React.FormEvent) => {
        e.preventDefault();
        statusForm.patch(`/fleet/vehicles/${vehicle.id}/status`, {
            preserveScroll: true,
            onSuccess: () => statusForm.reset('reason'),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Kendaraan ${vehicle.vehicle_code}`} />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title={`${vehicle.brand} ${vehicle.model} (${vehicle.vehicle_code})`}
                    description={`Plat ${vehicle.plate_number} • Tahun ${vehicle.year} • ${vehicle.category?.name ?? '-'}`}
                    badge={<StatusBadge status={vehicle.status} />}
                    actions={
                        <>
                            <Button asChild size="sm" variant="outline">
                                <Link href="/fleet/vehicles">
                                    <ArrowLeft className="size-4" />
                                    Kembali
                                </Link>
                            </Button>
                            <Button asChild size="sm" variant="outline">
                                <Link href={`/fleet/vehicles/${vehicle.id}/rentals`}>
                                    <History className="size-4" />
                                    Histori Rental
                                </Link>
                            </Button>
                            {can.update && (
                                <Button asChild size="sm">
                                    <Link href={`/fleet/vehicles/${vehicle.id}/edit`}>
                                        <Pencil className="size-4" />
                                        Edit
                                    </Link>
                                </Button>
                            )}
                            {can.delete && (
                                <Button size="sm" variant="destructive" onClick={handleDelete}>
                                    <Trash2 className="size-4" />
                                    Hapus
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard label="Tarif Efektif / Hari" value={`IDR ${Number(effectiveDailyRate).toLocaleString('id-ID')}`} icon={Car} />
                    <StatCard label="Odometer" value={`${vehicle.odometer_km.toLocaleString('id-ID')} km`} icon={Gauge} />
                    <StatCard label="Cabang" value={vehicle.branch?.name ?? '-'} icon={Building2} />
                    <StatCard label="Kondisi" value={vehicle.condition} />
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Spesifikasi Unit</CardTitle>
                        </CardHeader>
                        <CardContent className="grid grid-cols-2 gap-3 text-sm">
                            <div>
                                <span className="text-muted-foreground block text-xs">Tipe</span>
                                <span className="font-medium">{vehicle.type}</span>
                            </div>
                            <div>
                                <span className="text-muted-foreground block text-xs">Transmisi</span>
                                <span className="font-medium">{vehicle.transmission ?? '-'}</span>
                            </div>
                            <div>
                                <span className="text-muted-foreground block text-xs">Kapasitas Kursi</span>
                                <span className="font-medium">{vehicle.seat_capacity ?? '-'}</span>
                            </div>
                            <div>
                                <span className="text-muted-foreground block text-xs">Warna</span>
                                <span className="font-medium">{vehicle.color ?? '-'}</span>
                            </div>
                            <div className="col-span-2">
                                <span className="text-muted-foreground block text-xs">Lokasi Terakhir</span>
                                <span className="font-medium">{vehicle.current_location ?? '-'}</span>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Riwayat Perubahan Status</CardTitle>
                            <CardDescription>Catatan transisi status operasional kendaraan.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            {(vehicle.status_histories ?? []).length === 0 ? (
                                <p className="text-muted-foreground">Belum ada riwayat perubahan status.</p>
                            ) : (
                                (vehicle.status_histories ?? []).map((h) => (
                                    <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <StatusBadge status={h.to_status} />
                                                {h.from_status && <span className="text-muted-foreground text-xs">dari {h.from_status}</span>}
                                            </div>
                                            {h.reason && <div className="text-muted-foreground mt-1 text-xs">{h.reason}</div>}
                                        </div>
                                        <div className="text-muted-foreground text-right text-xs">
                                            <div>{h.changed_by?.name ?? 'Sistem'}</div>
                                            <div>{h.created_at}</div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>

                {can.change_status && statuses.length > 0 && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Ubah Status Kendaraan</CardTitle>
                            <CardDescription>
                                Status Booked dan Rented dikelola otomatis oleh proses reservasi &amp; rental.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={submitStatus} className="grid gap-3 sm:grid-cols-4 sm:items-end">
                                <div>
                                    <Label>Status Tujuan</Label>
                                    <Select value={statusForm.data.status} onValueChange={(v) => statusForm.setData('status', v)}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {statuses.map((s) => (
                                                <SelectItem key={s.value} value={s.value}>
                                                    {s.label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={statusForm.errors.status} />
                                </div>
                                <div className="sm:col-span-2">
                                    <Label htmlFor="status_reason">Alasan</Label>
                                    <Input
                                        id="status_reason"
                                        value={statusForm.data.reason}
                                        onChange={(e) => statusForm.setData('reason', e.target.value)}
                                        placeholder="Wajib untuk Maintenance atau Hilang"
                                    />
                                    <InputError message={statusForm.errors.reason} />
                                </div>
                                <Button type="submit" disabled={statusForm.processing}>
                                    {statusForm.processing ? 'Memproses...' : 'Perbarui Status'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}
            </PageShell>
        </AppLayout>
    );
}
