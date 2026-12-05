import { DataTableShell, EmptyState, PageHeader, PageShell, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Eye, History } from 'lucide-react';

interface RentalHistoryRow {
    id: number;
    rental_code: string;
    status: string;
    start_odometer_km: number;
    end_odometer_km: number | null;
    picked_up_at: string | null;
    completed_at: string | null;
    reservation?: { id: number; booking_code: string } | null;
}

export default function RentalsVehicleHistory({
    vehicle,
    rentals,
}: {
    vehicle: { id: number; vehicle_code: string; plate_number: string; brand: string; model: string; odometer_km: number; status: string };
    rentals: { data: RentalHistoryRow[] };
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Armada', href: '/fleet/vehicles' },
        { title: vehicle.vehicle_code, href: `/fleet/vehicles/${vehicle.id}` },
        { title: 'Histori Rental', href: `/fleet/vehicles/${vehicle.id}/rentals` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Histori Rental ${vehicle.vehicle_code}`} />
            <PageShell>
                <PageHeader
                    title={`Histori Rental — ${vehicle.brand} ${vehicle.model}`}
                    description={`${vehicle.vehicle_code} • Plat ${vehicle.plate_number} • Odometer ${vehicle.odometer_km.toLocaleString('id-ID')} km`}
                    badge={<StatusBadge status={vehicle.status} />}
                    actions={
                        <Button asChild size="sm" variant="outline">
                            <Link href={`/fleet/vehicles/${vehicle.id}`}>
                                <ArrowLeft className="size-4" />
                                Detail Kendaraan
                            </Link>
                        </Button>
                    }
                />

                {rentals.data.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={History}
                            title="Belum ada histori rental"
                            description="Kendaraan ini belum pernah dipakai dalam transaksi rental."
                        />
                    </Card>
                ) : (
                    <DataTableShell title="Riwayat Penggunaan Kendaraan">
                        <table className="w-full min-w-[680px] border-collapse text-sm">
                            <thead>
                                <tr className="bg-muted/45 border-b text-left text-xs font-medium text-muted-foreground">
                                    <th className="px-4 py-3">Kode Rental</th>
                                    <th className="px-4 py-3">Booking</th>
                                    <th className="px-4 py-3">Odometer</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rentals.data.map((r) => (
                                    <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                                        <td className="px-4 py-3 font-mono text-xs font-semibold">{r.rental_code}</td>
                                        <td className="px-4 py-3">{r.reservation?.booking_code ?? '-'}</td>
                                        <td className="px-4 py-3 text-xs">
                                            {r.start_odometer_km.toLocaleString('id-ID')} km
                                            {r.end_odometer_km !== null ? ` → ${r.end_odometer_km.toLocaleString('id-ID')} km` : ''}
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusBadge status={r.status} />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Button asChild size="sm" variant="outline">
                                                <Link href={`/rentals/${r.id}`}>
                                                    <Eye className="size-3.5" />
                                                    Detail
                                                </Link>
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </DataTableShell>
                )}
            </PageShell>
        </AppLayout>
    );
}
