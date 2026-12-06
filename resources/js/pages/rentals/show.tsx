import { FlashBanner } from '@/components/flash-banner';
import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Gauge, RotateCcw } from 'lucide-react';

interface RentalDetail {
    id: number;
    rental_code: string;
    status: string;
    start_odometer_km: number;
    end_odometer_km: number | null;
    picked_up_at: string | null;
    returned_at: string | null;
    completed_at: string | null;
    notes: string | null;
    vehicle?: { id: number; vehicle_code: string; plate_number: string; brand: string; model: string } | null;
    branch?: { id: number; name: string } | null;
    reservation?: { id: number; booking_code: string } | null;
    inspections?: { id: number; stage: string; odometer_km: number; condition: string; fuel_level_percent: number | null; notes: string | null }[];
    damage_reports?: { id: number; severity: string; part: string | null; description: string; estimated_cost: string | number | null }[];
    charges?: { id: number; type: string; description: string; amount: string | number }[];
}

export default function RentalsShow({
    rental,
    statusLabel,
    totalCharges,
    distanceKm,
    isLate,
    can,
}: {
    rental: RentalDetail;
    statusLabel: string;
    totalCharges: number;
    distanceKm: number | null;
    isLate: boolean;
    can: { return: boolean; complete: boolean };
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Transaksi Rental', href: '/rentals' },
        { title: rental.rental_code, href: `/rentals/${rental.id}` },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Rental ${rental.rental_code}`} />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title={rental.rental_code}
                    description={`${rental.vehicle ? `${rental.vehicle.brand} ${rental.vehicle.model} (${rental.vehicle.plate_number})` : '-'} • ${rental.branch?.name ?? '-'}`}
                    badge={<StatusBadge status={rental.status} label={statusLabel} />}
                    actions={
                        <>
                            <Button asChild size="sm" variant="outline">
                                <Link href="/rentals">
                                    <ArrowLeft className="size-4" />
                                    Kembali
                                </Link>
                            </Button>
                            {can.return && (
                                <Button asChild size="sm">
                                    <Link href={`/rentals/${rental.id}/return`}>
                                        <RotateCcw className="size-4" />
                                        Catat Pengembalian
                                    </Link>
                                </Button>
                            )}
                            {can.complete && (
                                <Button size="sm" onClick={() => router.post(`/rentals/${rental.id}/complete`)}>
                                    <CheckCircle2 className="size-4" />
                                    Selesaikan Rental
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard label="Odometer Awal" value={`${rental.start_odometer_km.toLocaleString('id-ID')} km`} icon={Gauge} />
                    <StatCard
                        label="Jarak Tempuh"
                        value={distanceKm !== null ? `${distanceKm.toLocaleString('id-ID')} km` : '-'}
                    />
                    <StatCard label="Total Biaya Tambahan" value={`IDR ${Number(totalCharges).toLocaleString('id-ID')}`} />
                    <StatCard label="Keterlambatan" value={isLate ? 'Terlambat' : 'Tepat Waktu'} />
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Inspeksi Kendaraan</CardTitle>
                            <CardDescription>Catatan inspeksi saat pickup dan return.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            {(rental.inspections ?? []).length === 0 ? (
                                <p className="text-muted-foreground">Belum ada catatan inspeksi.</p>
                            ) : (
                                (rental.inspections ?? []).map((ins) => (
                                    <div key={ins.id} className="rounded-xl border p-3">
                                        <div className="flex items-center justify-between">
                                            <span className="font-medium uppercase">{ins.stage}</span>
                                            <StatusBadge status={ins.condition} />
                                        </div>
                                        <div className="text-muted-foreground mt-1 text-xs">
                                            Odometer: {ins.odometer_km.toLocaleString('id-ID')} km • BBM: {ins.fuel_level_percent ?? '-'}%
                                        </div>
                                        {ins.notes && <p className="mt-1 text-xs">{ins.notes}</p>}
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Biaya Tambahan & Kerusakan</CardTitle>
                            <CardDescription>Denda keterlambatan, BBM, atau laporan kerusakan.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            {(rental.charges ?? []).length === 0 && (rental.damage_reports ?? []).length === 0 ? (
                                <p className="text-muted-foreground">Tidak ada biaya tambahan atau laporan kerusakan.</p>
                            ) : (
                                <>
                                    {(rental.charges ?? []).map((c) => (
                                        <div key={c.id} className="flex items-center justify-between rounded-xl border p-2.5">
                                            <div>
                                                <div className="font-medium">{c.description}</div>
                                                <div className="text-muted-foreground text-xs">{c.type}</div>
                                            </div>
                                            <span className="font-medium">IDR {Number(c.amount).toLocaleString('id-ID')}</span>
                                        </div>
                                    ))}
                                    {(rental.damage_reports ?? []).map((d) => (
                                        <div key={d.id} className="rounded-xl border p-2.5">
                                            <div className="flex items-center justify-between">
                                                <span className="font-medium">{d.part ?? 'Kerusakan'}</span>
                                                <StatusBadge status={d.severity} />
                                            </div>
                                            <p className="text-muted-foreground mt-1 text-xs">{d.description}</p>
                                        </div>
                                    ))}
                                </>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </PageShell>
        </AppLayout>
    );
}
