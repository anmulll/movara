import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    Activity,
    ArrowUpRight,
    BarChart3,
    Building2,
    Calculator,
    CalendarRange,
    Car,
    ClipboardList,
    Compass,
    KeyRound,
    LayoutGrid,
    Plus,
    ShieldAlert,
    ShieldCheck,
    UserCheck,
} from 'lucide-react';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
    },
];

export default function Dashboard() {
    const { auth } = usePage<SharedData>().props;
    const perms = new Set(auth.permissions ?? []);
    const canAny = (...list: string[]) => list.some((p) => perms.has(p));
    const canCreateReservation = perms.has('reservation.create');

    const modules = [
        {
            show: canAny('reservation.view', 'reservation.view-own', 'reservation.create'),
            title: 'Reservasi & Availability',
            desc: 'Cari ketersediaan, buat booking, batalkan, dan ajukan perubahan jadwal.',
            href: '/reservations',
            icon: CalendarRange,
        },
        {
            show: canAny('rental.view', 'rental.pickup', 'rental.return', 'rental.complete'),
            title: 'Transaksi Rental',
            desc: 'Catat serah terima pickup, pengembalian, inspeksi, dan penyelesaian rental.',
            href: '/rentals',
            icon: KeyRound,
        },
        {
            show: canAny('fleet.view', 'fleet.create', 'fleet.update'),
            title: 'Manajemen Armada',
            desc: 'Kelola daftar kendaraan, kategori tarif, kondisi, dan riwayat status unit.',
            href: '/fleet/vehicles',
            icon: Car,
        },
        {
            show: canAny('pricing.view', 'pricing.manage-rules'),
            title: 'Dynamic Pricing',
            desc: 'Aturan harga aktif/draft dan simulasi kalkulator rincian harga.',
            href: '/pricing',
            icon: Calculator,
        },
        {
            show: canAny('risk.view', 'risk.review', 'risk.manage-rules'),
            title: 'Risk & Fraud',
            desc: 'Skor risiko transaksi dan antrean manual review.',
            href: '/risk',
            icon: ShieldAlert,
        },
        {
            show: canAny('maintenance.view'),
            title: 'Predictive Maintenance',
            desc: 'Prediksi kebutuhan servis & rekomendasi jadwal berdasarkan histori unit.',
            href: '/predictive-maintenance',
            icon: Activity,
        },
        {
            show: canAny('bi.view-full', 'bi.view-financial', 'bi.view-limited'),
            title: 'BI Dashboard',
            desc: 'Ringkasan revenue, fleet, customer, dan maintenance sesuai cakupan.',
            href: '/bi',
            icon: BarChart3,
        },
        {
            show: canAny('dss.view'),
            title: 'Decision Support (DSS)',
            desc: 'Analisis akuisisi unit, peremajaan armada, dan performa cabang.',
            href: '/dss',
            icon: Compass,
        },
        {
            show: canAny('rbac.manage'),
            title: 'RBAC & Cabang',
            desc: 'Kelola role pengguna dan penugasan cakupan cabang.',
            href: '/admin/rbac',
            icon: ShieldCheck,
        },
        {
            show: canAny('audit.view'),
            title: 'Audit Log',
            desc: 'Jejak aktivitas login, reservasi, pricing, dan risk.',
            href: '/audit-logs',
            icon: ClipboardList,
        },
    ].filter((m) => m.show);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Dashboard MOVARA" />
            <div className="mx-auto flex h-full w-full max-w-[1600px] flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight md:text-[27px]">Selamat datang, {auth.user.name}</h1>
                        <p className="text-muted-foreground mt-1 text-sm">MOVARA — Vehicle Rental Management System</p>
                    </div>
                    {canCreateReservation && (
                        <Button asChild size="sm" className="shrink-0">
                            <Link href="/reservations/create">
                                <Plus className="size-4" />
                                Buat Reservasi
                            </Link>
                        </Button>
                    )}
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    <Card className="metric-card-surface">
                        <CardHeader className="pb-2">
                            <div className="bg-muted text-muted-foreground mb-2 flex size-8 items-center justify-center rounded-lg border">
                                <UserCheck className="size-4" />
                            </div>
                            <CardDescription>Role Aktif</CardDescription>
                            <CardTitle className="text-2xl font-semibold tracking-tight">{auth.roles.length}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-1.5">
                            {auth.roles.length > 0 ? (
                                auth.roles.map((r) => (
                                    <Badge key={r} variant="secondary">
                                        {r}
                                    </Badge>
                                ))
                            ) : (
                                <Badge variant="outline">Belum ada role</Badge>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="metric-card-surface">
                        <CardHeader className="pb-2">
                            <div className="bg-muted text-muted-foreground mb-2 flex size-8 items-center justify-center rounded-lg border">
                                <Building2 className="size-4" />
                            </div>
                            <CardDescription>Cakupan Cabang</CardDescription>
                            <CardTitle className="text-2xl font-semibold tracking-tight">
                                {auth.branches.length > 0 ? auth.branches.length : 'Semua'}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-wrap gap-1.5">
                            {auth.branches.length > 0 ? (
                                auth.branches.map((b) => (
                                    <Badge key={b.id} variant="outline">
                                        {b.code} — {b.name}
                                    </Badge>
                                ))
                            ) : (
                                <span className="text-muted-foreground text-xs">Akses sesuai role pengguna</span>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="metric-card-surface">
                        <CardHeader className="pb-2">
                            <div className="bg-muted text-muted-foreground mb-2 flex size-8 items-center justify-center rounded-lg border">
                                <LayoutGrid className="size-4" />
                            </div>
                            <CardDescription>Modul Tersedia</CardDescription>
                            <CardTitle className="text-2xl font-semibold tracking-tight">{modules.length}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <span className="text-muted-foreground text-xs">
                                Gunakan Ctrl+K atau sidebar untuk navigasi cepat
                            </span>
                        </CardContent>
                    </Card>
                </div>

                {modules.length === 0 ? (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Belum ada modul aktif untuk role Anda</CardTitle>
                            <CardDescription>
                                Hubungi System Administrator jika Anda memerlukan tambahan hak akses modul.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {modules.map((m) => (
                            <Card key={m.href} className="metric-card-surface flex flex-col justify-between transition-colors hover:border-foreground/25">
                                <CardHeader>
                                    <div className="bg-muted text-foreground mb-2 flex size-9 items-center justify-center rounded-lg border">
                                        <m.icon className="size-4" />
                                    </div>
                                    <CardTitle className="text-base font-semibold">{m.title}</CardTitle>
                                    <CardDescription className="text-xs leading-relaxed">{m.desc}</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Button asChild size="sm" variant="outline" className="w-full justify-between">
                                        <Link href={m.href}>
                                            <span>Buka Modul</span>
                                            <ArrowUpRight className="size-4" />
                                        </Link>
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
