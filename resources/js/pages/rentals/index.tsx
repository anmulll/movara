import { FlashBanner } from '@/components/flash-banner';
import { DataTableShell, EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { CalendarRange, CheckCircle2, Eye, KeyRound } from 'lucide-react';
import { useState } from 'react';

interface RentalRow {
    id: number;
    rental_code: string;
    status: string;
    start_odometer_km: number;
    end_odometer_km: number | null;
    picked_up_at: string | null;
    returned_at: string | null;
    scheduled_end_at: string | null;
    vehicle?: { id: number; vehicle_code: string; plate_number: string; brand: string; model: string } | null;
    branch?: { id: number; name: string } | null;
    reservation?: { id: number; booking_code: string } | null;
}

interface PaginatedRentals {
    data: RentalRow[];
    total: number;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Transaksi Rental', href: '/rentals' },
];

export default function RentalsIndex({
    rentals,
    filters,
    statuses,
}: {
    rentals: PaginatedRentals;
    filters: { status?: string; search?: string };
    statuses: { value: string; label: string }[];
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [status, setStatus] = useState(filters.status ?? 'all');

    const applyFilter = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/rentals',
            {
                search: search || undefined,
                status: status === 'all' ? undefined : status,
            },
            { preserveState: true, replace: true },
        );
    };

    const activeCount = rentals.data.filter((r) => r.status === 'active').length;
    const completedCount = rentals.data.filter((r) => r.status === 'completed').length;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Transaksi Rental" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Transaksi Rental (Pickup & Return)"
                    description="Pantau serah terima kendaraan, pengembalian, inspeksi kondisi, dan penyelesaian rental."
                    actions={
                        <Button asChild size="sm" variant="outline">
                            <Link href="/reservations">
                                <CalendarRange className="size-4" />
                                Lihat Reservasi
                            </Link>
                        </Button>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Transaksi" value={rentals.total} icon={KeyRound} />
                    <StatCard label="Sedang Berjalan" value={activeCount} />
                    <StatCard label="Selesai (Halaman Ini)" value={completedCount} icon={CheckCircle2} />
                </div>

                <Card>
                    <CardContent className="pt-6">
                        <form onSubmit={applyFilter} className="grid gap-3 sm:grid-cols-3">
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari kode rental, booking, atau plat..."
                            />
                            <Select value={status} onValueChange={setStatus}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Semua Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Status</SelectItem>
                                    {statuses.map((s) => (
                                        <SelectItem key={s.value} value={s.value}>
                                            {s.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button type="submit" variant="outline">
                                Terapkan Filter
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                {rentals.data.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={KeyRound}
                            title="Belum ada transaksi rental"
                            description="Rental dibuat melalui proses pickup pada reservasi berstatus Confirmed."
                        />
                    </Card>
                ) : (
                    <DataTableShell title="Daftar Rental" description={`Menampilkan ${rentals.data.length} dari ${rentals.total} transaksi.`}>
                        <table className="w-full min-w-[760px] border-collapse text-sm">
                            <thead>
                                <tr className="bg-muted/45 border-b text-left text-xs font-medium text-muted-foreground">
                                    <th className="px-4 py-3">Kode Rental</th>
                                    <th className="px-4 py-3">Kendaraan</th>
                                    <th className="px-4 py-3">Cabang</th>
                                    <th className="px-4 py-3">Odometer</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {rentals.data.map((r) => (
                                    <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-mono text-xs font-semibold">{r.rental_code}</div>
                                            {r.reservation && (
                                                <div className="text-muted-foreground text-xs">Booking: {r.reservation.booking_code}</div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-medium">
                                                {r.vehicle ? `${r.vehicle.brand} ${r.vehicle.model}` : '-'}
                                            </div>
                                            <div className="text-muted-foreground text-xs">
                                                {r.vehicle?.vehicle_code} • {r.vehicle?.plate_number}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">{r.branch?.name ?? '-'}</td>
                                        <td className="px-4 py-3 text-xs">
                                            <div>Mulai: {r.start_odometer_km.toLocaleString('id-ID')} km</div>
                                            {r.end_odometer_km !== null && (
                                                <div className="text-muted-foreground">Akhir: {r.end_odometer_km.toLocaleString('id-ID')} km</div>
                                            )}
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
