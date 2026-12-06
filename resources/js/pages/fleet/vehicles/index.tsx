import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { FlashBanner } from '@/components/flash-banner';
import { DataTableShell, EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Car, Eye, FolderKanban, Pencil, Plus, Wrench } from 'lucide-react';
import { useState } from 'react';

interface VehicleRow {
    id: number;
    vehicle_code: string;
    plate_number: string;
    brand: string;
    model: string;
    year: number;
    odometer_km: number;
    status: string;
    condition: string;
    daily_rate: string | null;
    category?: { id: number; name: string } | null;
    branch?: { id: number; name: string } | null;
}

interface PaginatedVehicles {
    data: VehicleRow[];
    total: number;
    links: { url: string | null; label: string; active: boolean }[];
}

interface OptionItem {
    id?: number;
    value?: string;
    name?: string;
    label?: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Armada', href: '/fleet/vehicles' },
];

export default function FleetVehiclesIndex({
    vehicles,
    filters,
    branches,
    categories,
    statuses,
}: {
    vehicles: PaginatedVehicles;
    filters: { branch_id?: string; category_id?: string; status?: string; search?: string };
    branches: OptionItem[];
    categories: OptionItem[];
    statuses: { value: string; label: string }[];
}) {
    const { auth } = usePage<SharedData>().props;
    const perms = new Set(auth.permissions ?? []);
    const canCreate = perms.has('fleet.create');
    const canUpdate = perms.has('fleet.update');

    const [search, setSearch] = useState(filters.search ?? '');
    const [branchId, setBranchId] = useState(filters.branch_id ? String(filters.branch_id) : 'all');
    const [categoryId, setCategoryId] = useState(filters.category_id ? String(filters.category_id) : 'all');
    const [status, setStatus] = useState(filters.status ?? 'all');

    const applyFilter = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/fleet/vehicles',
            {
                search: search || undefined,
                branch_id: branchId === 'all' ? undefined : branchId,
                category_id: categoryId === 'all' ? undefined : categoryId,
                status: status === 'all' ? undefined : status,
            },
            { preserveState: true, replace: true },
        );
    };

    const availableCount = vehicles.data.filter((v) => v.status === 'available').length;
    const maintenanceCount = vehicles.data.filter((v) => v.status === 'maintenance').length;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Daftar Armada" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Manajemen Armada"
                    description="Pantau unit kendaraan, status operasional, kondisi, odometer, dan cakupan cabang."
                    actions={
                        <>
                            <Button asChild size="sm" variant="outline">
                                <Link href="/fleet/categories">
                                    <FolderKanban className="size-4" />
                                    Kategori
                                </Link>
                            </Button>
                            {canCreate && (
                                <Button asChild size="sm">
                                    <Link href="/fleet/vehicles/create">
                                        <Plus className="size-4" />
                                        Tambah Kendaraan
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Armada" value={vehicles.total} icon={Car} />
                    <StatCard label="Siap Sewa (Halaman Ini)" value={availableCount} />
                    <StatCard label="Dalam Maintenance (Halaman Ini)" value={maintenanceCount} icon={Wrench} />
                </div>

                <Card>
                    <CardContent className="pt-6">
                        <form onSubmit={applyFilter} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari kode, plat, merek..."
                            />
                            <Select value={branchId} onValueChange={setBranchId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Semua Cabang" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Cabang</SelectItem>
                                    {branches.map((b) => (
                                        <SelectItem key={b.id} value={String(b.id)}>
                                            {b.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Select value={categoryId} onValueChange={setCategoryId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Semua Kategori" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Kategori</SelectItem>
                                    {categories.map((c) => (
                                        <SelectItem key={c.id} value={String(c.id)}>
                                            {c.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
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

                {vehicles.data.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={Car}
                            title="Tidak ada kendaraan ditemukan"
                            description="Coba ubah filter pencarian atau tambahkan unit kendaraan baru."
                        />
                    </Card>
                ) : (
                    <DataTableShell title="Daftar Kendaraan" description={`Menampilkan ${vehicles.data.length} dari ${vehicles.total} unit.`}>
                        <table className="w-full min-w-[780px] border-collapse text-sm">
                            <thead>
                                <tr className="bg-muted/45 border-b text-left text-xs font-medium text-muted-foreground">
                                    <th className="px-4 py-3">Kode / Plat</th>
                                    <th className="px-4 py-3">Kendaraan</th>
                                    <th className="px-4 py-3">Cabang & Kategori</th>
                                    <th className="px-4 py-3">Odometer</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Kondisi</th>
                                    <th className="px-4 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {vehicles.data.map((v) => (
                                    <tr key={v.id} className="hover:bg-muted/40 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-mono text-xs font-semibold">{v.vehicle_code}</div>
                                            <div className="text-muted-foreground text-xs">{v.plate_number}</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <VehicleVisual
                                                    categoryCode={v.category?.name ?? 'MPV'}
                                                    alt={`${v.brand} ${v.model}`}
                                                    className="h-11 w-16 shrink-0 rounded-lg border"
                                                />
                                                <div>
                                                    <div className="font-medium">
                                                        {v.brand} {v.model}
                                                    </div>
                                                    <div className="text-muted-foreground text-xs">Tahun {v.year}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div>{v.branch?.name ?? '-'}</div>
                                            <div className="text-muted-foreground text-xs">{v.category?.name ?? '-'}</div>
                                        </td>
                                        <td className="px-4 py-3">{v.odometer_km.toLocaleString('id-ID')} km</td>
                                        <td className="px-4 py-3">
                                            <StatusBadge status={v.status} />
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusBadge status={v.condition} />
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <Button asChild size="sm" variant="outline">
                                                    <Link href={`/fleet/vehicles/${v.id}`}>
                                                        <Eye className="size-3.5" />
                                                        Detail
                                                    </Link>
                                                </Button>
                                                {canUpdate && (
                                                    <Button asChild size="sm" variant="ghost">
                                                        <Link href={`/fleet/vehicles/${v.id}/edit`}>
                                                            <Pencil className="size-3.5" />
                                                        </Link>
                                                    </Button>
                                                )}
                                            </div>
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
