import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Link } from '@inertiajs/react';
import { CalendarPlus, Car, KeyRound, MapPin, RotateCcw, Search, ShieldAlert, UserCheck } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface AdminRentalDashboardData {
    kpis: {
        ready_pickup_count: number;
        active_rentals_count: number;
        pending_customers_count: number;
        available_vehicles_count: number;
    };
    pickup_queue: {
        id: number;
        booking_code: string;
        vehicle_label: string;
        branch_name: string;
        start_at: string | null;
    }[];
    active_rentals: {
        id: number;
        rental_code: string;
        vehicle_label: string;
        branch_name: string;
        scheduled_end_at: string | null;
        is_late: boolean;
    }[];
    alerts: {
        pending_risk_count: number;
        geofence_exited_count: number;
    };
}

export function AdminRentalDashboard({ userName, data }: { userName: string; data: AdminRentalDashboardData }) {
    const [tab, setTab] = useState<'all' | 'pickup' | 'active'>('all');
    const [query, setQuery] = useState('');

    const filteredPickup = useMemo(() => {
        const q = query.trim().toLowerCase();
        return data.pickup_queue.filter(
            (i) => !q || i.booking_code.toLowerCase().includes(q) || i.vehicle_label.toLowerCase().includes(q),
        );
    }, [data.pickup_queue, query]);

    const filteredActive = useMemo(() => {
        const q = query.trim().toLowerCase();
        return data.active_rentals.filter(
            (i) => !q || i.rental_code.toLowerCase().includes(q) || i.vehicle_label.toLowerCase().includes(q),
        );
    }, [data.active_rentals, query]);

    return (
        <PageShell>
            <PageHeader
                title="Operasional Cabang"
                description={`Halo ${userName} — pantau antrean serah terima, sewa yang sedang berjalan, verifikasi pelanggan, dan kesiapan armada cabang.`}
                actions={
                    <>
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                            <Link href="/fleet/timeline">
                                <Car className="size-4" />
                                Jadwal Armada
                            </Link>
                        </Button>
                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                            <Link href="/admin/customers">
                                <UserCheck className="size-4" />
                                Verifikasi Pelanggan
                            </Link>
                        </Button>
                        <Button asChild size="sm" className="rounded-xl">
                            <Link href="/reservations/create">
                                <CalendarPlus className="size-4" />
                                Buat Pesanan
                            </Link>
                        </Button>
                    </>
                }
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Siap Diserahkan" value={data.kpis.ready_pickup_count} icon={KeyRound} note="Pesanan terkonfirmasi menunggu serah terima" />
                <StatCard label="Sedang Disewa" value={data.kpis.active_rentals_count} icon={RotateCcw} note="Unit sedang digunakan pelanggan" />
                <StatCard label="Menunggu Verifikasi" value={data.kpis.pending_customers_count} icon={UserCheck} note="Pelanggan perlu dicek datanya" />
                <StatCard label="Armada Siap Sewa" value={data.kpis.available_vehicles_count} icon={Car} note="Unit tersedia di cabang Anda" />
            </div>

            {(data.alerts.pending_risk_count > 0 || data.alerts.geofence_exited_count > 0) && (
                <div className="grid gap-3 md:grid-cols-2">
                    {data.alerts.pending_risk_count > 0 && (
                        <Card className="interactive-card border-rose-500/40">
                            <CardContent className="flex items-center justify-between gap-3 pt-5">
                                <div className="flex items-center gap-3">
                                    <ShieldAlert className="size-5 text-rose-600" />
                                    <div>
                                        <div className="text-sm font-semibold">{data.alerts.pending_risk_count} Transaksi Perlu Tinjauan Risiko</div>
                                        <div className="text-muted-foreground text-xs">Transaksi berisiko tinggi menunggu keputusan Anda.</div>
                                    </div>
                                </div>
                                <Button asChild size="sm" variant="outline">
                                    <Link href="/risk">Tinjau</Link>
                                </Button>
                            </CardContent>
                        </Card>
                    )}
                    {data.alerts.geofence_exited_count > 0 && (
                        <Card className="interactive-card border-amber-500/40">
                            <CardContent className="flex items-center justify-between gap-3 pt-5">
                                <div className="flex items-center gap-3">
                                    <MapPin className="size-5 text-amber-600" />
                                    <div>
                                        <div className="text-sm font-semibold">{data.alerts.geofence_exited_count} Peringatan Keluar Batas Wilayah</div>
                                        <div className="text-muted-foreground text-xs">Periksa posisi kendaraan pada peta pemantauan.</div>
                                    </div>
                                </div>
                                <Button asChild size="sm" variant="outline">
                                    <Link href="/monitoring">Buka Peta</Link>
                                </Button>
                            </CardContent>
                        </Card>
                    )}
                </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="border-border inline-flex rounded-lg border p-0.5 text-xs">
                    {[
                        { id: 'all', label: 'Semua Antrean' },
                        { id: 'pickup', label: `Siap Diserahkan (${data.pickup_queue.length})` },
                        { id: 'active', label: `Sedang Disewa (${data.active_rentals.length})` },
                    ].map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setTab(item.id as 'all' | 'pickup' | 'active')}
                            className={`rounded-md px-3 py-1.5 transition-colors ${
                                tab === item.id ? 'bg-muted font-medium' : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
                <div className="relative w-full sm:w-64">
                    <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4" />
                    <Input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Cari kode pesanan, sewa, atau plat..."
                        aria-label="Cari kode pesanan, sewa, atau plat"
                        className="h-9 pl-8 text-xs"
                    />
                </div>
            </div>

            <div className={`grid gap-4 ${tab === 'all' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
                {(tab === 'all' || tab === 'pickup') && (
                    <Card className="rounded-2xl">
                        <CardHeader className="flex flex-row items-center justify-between border-b pb-3.5">
                            <div>
                                <CardTitle className="text-base">Antrean Serah Terima</CardTitle>
                                <CardDescription>Pesanan terkonfirmasi yang siap diserahkan kepada pelanggan.</CardDescription>
                            </div>
                            <Link href="/reservations" className="text-primary text-xs font-medium hover:underline">
                                Lihat semua →
                            </Link>
                        </CardHeader>
                        <CardContent className="space-y-2.5 pt-4">
                            {filteredPickup.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">Tidak ada antrean serah terima yang cocok.</p>
                            ) : (
                                filteredPickup.map((item) => (
                                    <div key={item.id} className="hover:bg-muted/40 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3.5 transition-colors">
                                        <div>
                                            <div className="text-sm font-semibold">{item.booking_code} — {item.vehicle_label}</div>
                                            <div className="text-muted-foreground text-xs">{item.branch_name} • Mulai {item.start_at}</div>
                                        </div>
                                        <Button asChild size="sm" className="rounded-xl">
                                            <Link href={`/reservations/${item.id}/pickup`}>Mulai Serah Terima</Link>
                                        </Button>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                )}

                {(tab === 'all' || tab === 'active') && (
                    <Card className="rounded-2xl">
                        <CardHeader className="flex flex-row items-center justify-between border-b pb-3.5">
                            <div>
                                <CardTitle className="text-base">Sewa Sedang Berjalan</CardTitle>
                                <CardDescription>Catat pengembalian &amp; pengecekan kondisi saat unit kembali.</CardDescription>
                            </div>
                            <Link href="/rentals" className="text-primary text-xs font-medium hover:underline">
                                Lihat semua →
                            </Link>
                        </CardHeader>
                        <CardContent className="space-y-2.5 pt-4">
                            {filteredActive.length === 0 ? (
                                <p className="text-muted-foreground py-6 text-center text-sm">Tidak ada transaksi sewa aktif yang cocok.</p>
                            ) : (
                                filteredActive.map((rt) => (
                                    <div key={rt.id} className="hover:bg-muted/40 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3.5 transition-colors">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-semibold">{rt.rental_code}</span>
                                                {rt.is_late && <StatusBadge status="overdue" label="Terlambat" />}
                                            </div>
                                            <div className="text-muted-foreground text-xs">{rt.vehicle_label} • Kembali {rt.scheduled_end_at}</div>
                                        </div>
                                        <Button asChild size="sm" variant="outline" className="rounded-xl">
                                            <Link href={`/rentals/${rt.id}/return`}>Catat Pengembalian</Link>
                                        </Button>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                )}
            </div>
        </PageShell>
    );
}
