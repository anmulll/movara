import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { Activity, BarChart3, Calculator, CalendarRange, ClipboardList, Compass, ShieldAlert, ShieldCheck } from 'lucide-react';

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

    const modules = [
        {
            show: canAny('reservation.view', 'reservation.view-own', 'reservation.create'),
            title: 'Reservasi & Availability',
            desc: 'Cari ketersediaan, buat booking, batalkan, dan ajukan perubahan jadwal.',
            href: '/reservations',
            icon: CalendarRange,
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
            <div className="flex h-full flex-1 flex-col gap-4 rounded-xl p-4">
                <Card>
                    <CardHeader>
                        <CardTitle>Selamat datang, {auth.user.name}</CardTitle>
                        <CardDescription>MOVARA — Vehicle Rental Management System</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="text-muted-foreground">Role:</span>
                        {auth.roles.length > 0 ? (
                            auth.roles.map((r) => (
                                <Badge key={r} variant="secondary">
                                    {r}
                                </Badge>
                            ))
                        ) : (
                            <Badge variant="outline">Belum ada role</Badge>
                        )}
                        {auth.branches.length > 0 && (
                            <>
                                <span className="text-muted-foreground ml-3">Cabang:</span>
                                {auth.branches.map((b) => (
                                    <Badge key={b.id} variant="outline">
                                        {b.code} — {b.name}
                                    </Badge>
                                ))}
                            </>
                        )}
                    </CardContent>
                </Card>

                {modules.length === 0 ? (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Belum ada modul aktif untuk role Anda</CardTitle>
                            <CardDescription>
                                Modul operasional lainnya (Fleet/Maintenance, Billing) sedang disiapkan oleh anggota tim terkait.
                            </CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {modules.map((m) => (
                            <Card key={m.href} className="flex flex-col justify-between">
                                <CardHeader>
                                    <div className="flex items-center gap-2">
                                        <m.icon className="text-primary h-5 w-5" />
                                        <CardTitle className="text-base">{m.title}</CardTitle>
                                    </div>
                                    <CardDescription>{m.desc}</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Button asChild size="sm" variant="outline">
                                        <Link href={m.href}>Buka Modul</Link>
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
