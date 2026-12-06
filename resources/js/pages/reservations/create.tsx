import { VehicleVisual } from '@/components/customer/vehicle-visual';
import InputError from '@/components/input-error';
import { MOVARA_EASE } from '@/components/motion-primitives';
import { PageHeader, PageShell } from '@/components/studio-ui';
import { AnimatePresence, motion } from 'framer-motion';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BranchSummary, type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Calendar, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';

interface OptionItem {
    id: number;
    label: string;
    branch_id?: number;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Reservasi', href: '/reservations' },
    { title: 'Buat Booking', href: '/reservations/create' },
];

const STAFF_ROLES = new Set(['Admin Rental', 'Manager Cabang', 'Finance Staff', 'Teknisi', 'Owner', 'System Administrator']);

export default function ReservationsCreate({
    branches,
    vehicles,
    customers,
    preselected,
}: {
    branches: BranchSummary[];
    vehicles: OptionItem[];
    customers: OptionItem[];
    preselected?: { vehicle_id?: string | null; branch_id?: string | null };
}) {
    const { auth } = usePage<SharedData>().props;
    const roles = auth?.roles ?? [];
    const isCustomerOnly = roles.includes('Customer') && !roles.some((r) => STAFF_ROLES.has(r));

    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const defaultStart = urlParams?.get('start_at') || new Date(Date.now() + 86400000).toISOString().slice(0, 16);
    const defaultEnd = urlParams?.get('end_at') || new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16);

    const initialVehicle =
        preselected?.vehicle_id && vehicles.some((v) => String(v.id) === preselected.vehicle_id)
            ? preselected.vehicle_id
            : vehicles[0]
              ? String(vehicles[0].id)
              : '';
    const initialBranch =
        preselected?.branch_id && branches.some((b) => String(b.id) === preselected.branch_id)
            ? preselected.branch_id
            : branches[0]
              ? String(branches[0].id)
              : '';
    const queryReturnBranch = urlParams?.get('return_branch_id');
    const initialReturnBranch =
        queryReturnBranch && branches.some((b) => String(b.id) === queryReturnBranch) ? queryReturnBranch : initialBranch;

    const { data, setData, post, processing, errors } = useForm({
        customer_id: customers[0] ? String(customers[0].id) : '',
        vehicle_id: initialVehicle,
        branch_id: initialBranch,
        return_branch_id: initialReturnBranch,
        start_at: defaultStart,
        end_at: defaultEnd,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/reservations');
    };

    const formErrors = errors as Record<string, string | undefined>;
    const selectedVehicle = useMemo(() => vehicles.find((v) => String(v.id) === data.vehicle_id), [vehicles, data.vehicle_id]);
    const selectedPickupBranch = useMemo(() => branches.find((b) => String(b.id) === data.branch_id), [branches, data.branch_id]);
    const selectedReturnBranch = useMemo(() => branches.find((b) => String(b.id) === data.return_branch_id), [branches, data.return_branch_id]);

    const durationDays = useMemo(() => {
        const s = new Date(data.start_at).getTime();
        const e = new Date(data.end_at).getTime();
        if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 1;
        return Math.max(1, Math.ceil((e - s) / 86400000));
    }, [data.start_at, data.end_at]);

    const visualCategory = useMemo(() => {
        const lbl = (selectedVehicle?.label ?? '').toUpperCase();
        if (lbl.includes('FORTUNER')) return 'SUV';
        if (lbl.includes('BRIO') || lbl.includes('IGNIS')) return 'CITY';
        return 'MPV';
    }, [selectedVehicle]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={isCustomerOnly ? 'Pesan Armada — MOVARA' : 'Buat Booking'} />
            <PageShell className={isCustomerOnly ? 'max-w-6xl' : undefined}>
                {isCustomerOnly && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Button asChild variant="ghost" size="sm" className="-ml-2">
                            <Link href={data.vehicle_id ? `/catalog/${data.vehicle_id}` : '/catalog'}>
                                <ArrowLeft className="size-4" />
                                Kembali ke Detail Mobil
                            </Link>
                        </Button>
                        <ol className="flex items-center gap-2 text-xs">
                            <li className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium">
                                <CheckCircle2 className="size-3.5" />
                                <span>1. Detail &amp; Jadwal</span>
                            </li>
                            <span className="text-muted-foreground">→</span>
                            <li className="bg-primary text-primary-foreground inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium">
                                <span>2. Konfirmasi Pesanan</span>
                            </li>
                            <span className="text-muted-foreground">→</span>
                            <li className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-3 py-1">
                                <span>3. Pembayaran</span>
                            </li>
                        </ol>
                    </div>
                )}
                <PageHeader
                    title={isCustomerOnly ? 'Konfirmasi Pemesanan Anda' : 'Buat Reservasi Baru'}
                    description={
                        isCustomerOnly
                            ? 'Periksa kembali mobil pilihan, cabang pengambilan & pengembalian, serta jadwal perjalanan Anda.'
                            : 'Validasi kelayakan pelanggan & kendaraan, cegah bentrok jadwal, hitung tarif otomatis, dan periksa risiko transaksi.'
                    }
                    actions={undefined}
                />

                {(vehicles.length === 0 || customers.length === 0) && (
                    <Alert>
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>
                            {vehicles.length === 0 && 'Belum ada kendaraan operasional tersedia. '}
                            {customers.length === 0 && 'Profil customer belum tersedia atau belum terverifikasi.'}
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
                    <Card className={isCustomerOnly ? 'rounded-2xl lg:col-span-7' : 'max-w-2xl lg:col-span-8'}>
                        <CardHeader>
                            <CardTitle className="text-base">Detail Pemesanan</CardTitle>
                            <CardDescription>
                                Sistem otomatis memeriksa ketersediaan unit dan menghitung rincian harga resmi.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={submit} className="space-y-5">
                                {formErrors.booking && (
                                    <Alert variant="destructive">
                                        <AlertDescription>{formErrors.booking}</AlertDescription>
                                    </Alert>
                                )}

                                <div className={`grid gap-4 ${isCustomerOnly ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
                                    {!isCustomerOnly && (
                                        <div>
                                            <Label>Customer</Label>
                                            <Select value={data.customer_id} onValueChange={(v) => setData('customer_id', v)}>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Pilih customer" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {customers.map((c) => (
                                                        <SelectItem key={c.id} value={String(c.id)}>
                                                            {c.label}
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError message={errors.customer_id} />
                                        </div>
                                    )}
                                    <div>
                                        <Label>Kendaraan Pilihan</Label>
                                        <Select value={data.vehicle_id} onValueChange={(v) => setData('vehicle_id', v)}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Pilih kendaraan" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {vehicles.map((v) => (
                                                    <SelectItem key={v.id} value={String(v.id)}>
                                                        {v.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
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
                                        <Label>Cabang Pengembalian</Label>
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

                                <div className="flex flex-wrap gap-2 pt-2">
                                    <Button
                                        type="submit"
                                        size="lg"
                                        disabled={processing || branches.length === 0 || vehicles.length === 0 || customers.length === 0}
                                    >
                                        {processing ? 'Memproses Pesanan...' : isCustomerOnly ? 'Konfirmasi & Buat Pesanan' : 'Simpan Booking'}
                                    </Button>
                                    <Button type="button" size="lg" variant="outline" asChild>
                                        <Link href={isCustomerOnly ? '/catalog' : '/reservations'}>Batal</Link>
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>

                    {isCustomerOnly && (
                        <Card className="metric-card-surface sticky top-20 overflow-hidden rounded-2xl lg:col-span-5">
                            <div className="overflow-hidden border-b">
                                <AnimatePresence mode="wait">
                                    <motion.div
                                        key={visualCategory}
                                        initial={{ opacity: 0, scale: 1.04 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.98 }}
                                        transition={{ duration: 0.35, ease: MOVARA_EASE }}
                                    >
                                        <VehicleVisual categoryCode={visualCategory} className="h-48 w-full" />
                                    </motion.div>
                                </AnimatePresence>
                            </div>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">Ringkasan Pesanan</CardTitle>
                                <CardDescription className="text-xs">
                                    {selectedVehicle?.label ?? 'Pilih kendaraan di sebelah kiri'}
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4 text-xs">
                                <div className="space-y-2 rounded-xl border p-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground flex items-center gap-1.5">
                                            <MapPin className="size-3.5" /> Cabang Pengambilan
                                        </span>
                                        <span className="font-medium">{selectedPickupBranch?.name ?? '-'}</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground flex items-center gap-1.5">
                                            <MapPin className="size-3.5" /> Cabang Pengembalian
                                        </span>
                                        <span className="font-medium">{selectedReturnBranch?.name ?? '-'}</span>
                                    </div>
                                    <div className="flex items-center justify-between border-t pt-2">
                                        <span className="text-muted-foreground flex items-center gap-1.5">
                                            <Calendar className="size-3.5" /> Durasi
                                        </span>
                                        <span className="font-semibold tabular-nums">{durationDays} Hari</span>
                                    </div>
                                </div>

                                <div className="text-muted-foreground space-y-2 pt-1">
                                    <div className="flex items-start gap-2">
                                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                        <span>Ketersediaan unit langsung dikunci setelah pesanan dibuat.</span>
                                    </div>
                                    <div className="flex items-start gap-2">
                                        <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                        <span>Diskon membership dan kalkulasi harga final dihitung otomatis.</span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </PageShell>
        </AppLayout>
    );
}
