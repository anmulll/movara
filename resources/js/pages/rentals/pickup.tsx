import { VehicleVisual } from '@/components/customer/vehicle-visual';
import { FlashBanner } from '@/components/flash-banner';
import InputError from '@/components/input-error';
import { SignaturePad } from '@/components/signature-pad';
import { PageHeader, PageShell } from '@/components/studio-ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { CheckCircle2, Fuel, Gauge, Upload } from 'lucide-react';

export default function RentalsPickup({
    reservation,
    vehicle,
    conditions,
}: {
    reservation: { id: number; booking_code: string; start_at: string; end_at: string; status: string };
    vehicle: { id: number; vehicle_code: string; plate_number: string; brand: string; model: string; odometer_km: number; condition: string } | null;
    conditions: { value: string; label: string }[];
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Beranda', href: '/dashboard' },
        { title: 'Reservasi', href: '/reservations' },
        { title: `Serah Terima ${reservation.booking_code}`, href: `/reservations/${reservation.id}/pickup` },
    ];

    const { data, setData, post, processing, errors } = useForm<{
        odometer_km: string;
        condition: string;
        fuel_level_percent: string;
        notes: string;
        photos: File[];
        customer_signature: string;
    }>({
        odometer_km: vehicle ? String(vehicle.odometer_km) : '0',
        condition: vehicle?.condition ?? conditions[0]?.value ?? 'good',
        fuel_level_percent: '100',
        notes: '',
        photos: [],
        customer_signature: '',
    });

    const formErrors = errors as Record<string, string | undefined>;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(`/reservations/${reservation.id}/pickup`, { forceFormData: true });
    };

    const guessCat = (model?: string) => {
        const m = (model ?? '').toUpperCase();
        if (m.includes('FORTUNER') || m.includes('PAJERO')) return 'SUV';
        if (m.includes('BRIO') || m.includes('IGNIS') || m.includes('YARIS')) return 'CITY';
        return 'MPV';
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Serah Terima ${reservation.booking_code}`} />
            <PageShell>
                <PageHeader
                    title={`Serah Terima Kendaraan — ${reservation.booking_code}`}
                    description={
                        vehicle
                            ? `${vehicle.brand} ${vehicle.model} (${vehicle.plate_number})`
                            : 'Catat kondisi awal kendaraan sebelum kunci diserahkan ke pelanggan.'
                    }
                />

                <FlashBanner />

                <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
                    <Card className="metric-card-surface rounded-2xl lg:col-span-7">
                        <CardHeader className="border-b pb-4">
                            <CardTitle className="text-base">Pemeriksaan Awal &amp; Dokumentasi Serah Terima</CardTitle>
                            <CardDescription>Wajib mengunggah minimal 1 foto kondisi kendaraan sebelum menyerahkan kunci.</CardDescription>
                        </CardHeader>
                        <CardContent className="pt-5">
                            <form onSubmit={submit} className="space-y-5">
                                {formErrors.rental && (
                                    <Alert variant="destructive">
                                        <AlertDescription>{formErrors.rental}</AlertDescription>
                                    </Alert>
                                )}

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="odometer_km">Odometer Awal (km)</Label>
                                        <Input
                                            id="odometer_km"
                                            type="number"
                                            className="h-10 tabular-nums"
                                            min={vehicle?.odometer_km ?? 0}
                                            value={data.odometer_km}
                                            onChange={(e) => setData('odometer_km', e.target.value)}
                                            required
                                        />
                                        <InputError message={errors.odometer_km} />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Kondisi Kendaraan</Label>
                                        <Select value={data.condition} onValueChange={(v) => setData('condition', v)}>
                                            <SelectTrigger className="h-10">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {conditions.map((c) => (
                                                    <SelectItem key={c.value} value={c.value}>
                                                        {c.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <InputError message={errors.condition} />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="fuel" className="flex items-center gap-1.5">
                                            <Fuel className="size-3.5" /> Level Bahan Bakar (%)
                                        </Label>
                                        <span className="text-xs font-semibold tabular-nums">{data.fuel_level_percent}%</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {['25', '50', '75', '100'].map((pct) => (
                                            <button
                                                key={pct}
                                                type="button"
                                                onClick={() => setData('fuel_level_percent', pct)}
                                                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                                    data.fuel_level_percent === pct
                                                        ? 'border-primary bg-primary text-primary-foreground'
                                                        : 'border-border text-muted-foreground hover:bg-muted'
                                                }`}
                                            >
                                                {pct}%
                                            </button>
                                        ))}
                                        <Input
                                            id="fuel"
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={data.fuel_level_percent}
                                            onChange={(e) => setData('fuel_level_percent', e.target.value)}
                                            className="h-9 w-24 text-xs tabular-nums"
                                        />
                                    </div>
                                    <InputError message={errors.fuel_level_percent} />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="photos">Foto Kondisi Kendaraan (min. 1 foto)</Label>
                                    <label
                                        htmlFor="photos"
                                        className="hover:bg-muted/50 border-border flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-5 text-center transition-colors"
                                    >
                                        <Upload className="text-muted-foreground size-5" />
                                        {data.photos.length > 0 ? (
                                            <>
                                                <span className="text-sm font-medium">{data.photos.length} foto siap diunggah</span>
                                                <span className="text-muted-foreground max-w-md truncate text-xs">
                                                    {data.photos.map((f) => f.name).join(', ')}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <span className="text-sm font-medium">Klik untuk memilih foto kondisi unit</span>
                                                <span className="text-muted-foreground text-xs">JPG, PNG, atau WebP (bisa pilih beberapa foto)</span>
                                            </>
                                        )}
                                        <input
                                            id="photos"
                                            type="file"
                                            multiple
                                            accept=".jpg,.jpeg,.png,.webp"
                                            className="sr-only"
                                            onChange={(e) => setData('photos', Array.from(e.target.files ?? []))}
                                            required
                                        />
                                    </label>
                                    <InputError message={errors.photos} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="notes">Catatan Tambahan (Opsional)</Label>
                                    <Input
                                        id="notes"
                                        className="h-10"
                                        value={data.notes}
                                        onChange={(e) => setData('notes', e.target.value)}
                                        placeholder="Contoh: Baret halus di bumper belakang kiri, ban serep lengkap"
                                    />
                                </div>

                                <SignaturePad
                                    value={data.customer_signature}
                                    onChange={(sig) => setData('customer_signature', sig)}
                                    label="Tanda Tangan Digital Serah Terima (e-BAST)"
                                />

                                <div className="flex flex-wrap gap-2 border-t pt-4">
                                    <Button type="submit" size="lg" className="rounded-xl" disabled={processing}>
                                        {processing ? 'Menyimpan Serah Terima...' : 'Konfirmasi Serah Terima'}
                                    </Button>
                                    <Button type="button" size="lg" variant="outline" className="rounded-xl" asChild>
                                        <Link href="/reservations">Batal</Link>
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>

                    <Card className="overflow-hidden rounded-2xl lg:col-span-5">
                        {vehicle && (
                            <VehicleVisual
                                categoryCode={guessCat(vehicle.model)}
                                alt={`${vehicle.brand} ${vehicle.model}`}
                                className="h-44 w-full border-b"
                            />
                        )}
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                {vehicle ? `${vehicle.brand} ${vehicle.model}` : `Pesanan ${reservation.booking_code}`}
                            </CardTitle>
                            <CardDescription className="text-xs">
                                {vehicle ? `${vehicle.plate_number} • ${vehicle.vehicle_code}` : 'Ringkasan serah terima'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4 text-xs">
                            <div className="bg-muted/35 space-y-2 rounded-xl border p-3.5 tabular-nums">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Jadwal Mulai</span>
                                    <span className="font-medium">{reservation.start_at}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Jadwal Selesai</span>
                                    <span className="font-medium">{reservation.end_at}</span>
                                </div>
                                {vehicle && (
                                    <div className="flex justify-between border-t pt-2">
                                        <span className="text-muted-foreground flex items-center gap-1">
                                            <Gauge className="size-3.5" /> Odometer Tercatat
                                        </span>
                                        <span className="font-semibold">{vehicle.odometer_km.toLocaleString('id-ID')} km</span>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2">
                                <div className="text-muted-foreground font-semibold uppercase">Checklist Petugas Cabang</div>
                                {[
                                    'Cocokkan KTP & SIM A asli milik penyewa',
                                    'Dokumentasikan foto bodi, interior, dan meter BBM',
                                    'Serahkan kunci kendaraan & salinan STNK resmi',
                                ].map((item) => (
                                    <div key={item} className="flex items-start gap-2">
                                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                        <span className="text-muted-foreground leading-relaxed">{item}</span>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </PageShell>
        </AppLayout>
    );
}
