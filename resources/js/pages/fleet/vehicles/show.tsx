import { FlashBanner } from '@/components/flash-banner';
import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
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
    can,
}: {
    vehicle: VehicleDetail;
    effectiveDailyRate: number | string;
    can: { update: boolean; delete: boolean };
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Armada', href: '/fleet/vehicles' },
        { title: vehicle.vehicle_code, href: `/fleet/vehicles/${vehicle.id}` },
    ];

    const handleDelete = () => {
        router.delete(`/fleet/vehicles/${vehicle.id}`);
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
                                    <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5">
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
            </PageShell>
        </AppLayout>
    );
}
