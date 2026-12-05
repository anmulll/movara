import { FlashBanner } from '@/components/flash-banner';
import { MonitoringMap } from '@/components/monitoring-map';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { MapPin, Plus, Radio, Route, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

interface BranchOption {
    id: number;
    code: string;
    name: string;
}

interface SnapshotItem {
    device_id: number;
    vehicle_id: number;
    branch_id: number;
    branch_name: string | null;
    provider_code: string;
    device_uid: string;
    device_status: string;
    device_is_simulated: boolean;
    last_seen_at: string | null;
    has_location: boolean;
    latitude: number | null;
    longitude: number | null;
    speed: number | null;
    heading: number | null;
    source_timestamp: string | null;
    received_at: string | null;
    is_stale: boolean;
    is_simulated: boolean;
    freshness_status: 'actual' | 'stale' | 'no_data';
}

interface GeofenceItem {
    id: number;
    branch_id: number;
    branch_name: string | null;
    name: string;
    description: string | null;
    geometry_geojson: Record<string, unknown>;
    is_active: boolean;
}

interface GeofenceEventItem {
    id: number;
    vehicle_id: number;
    geofence_name: string | null;
    branch_name: string | null;
    event_type: string;
    latitude: number;
    longitude: number;
    detected_at: string | null;
    is_simulated: boolean;
}

interface TripPointItem {
    id: number;
    latitude: number;
    longitude: number;
    speed: number | null;
    heading: number | null;
    source_timestamp: string | null;
    received_at: string | null;
    is_simulated: boolean;
}

const DEFAULT_POLYGON_GEOJSON = JSON.stringify(
    {
        type: 'Polygon',
        coordinates: [
            [
                [119.4, -5.18],
                [119.47, -5.18],
                [119.47, -5.11],
                [119.4, -5.11],
                [119.4, -5.18],
            ],
        ],
    },
    null,
    2,
);

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'GPS Monitoring', href: '/monitoring' },
];

export default function MonitoringIndex({
    snapshots,
    geofences,
    events,
    tripHistory,
    branches,
    filters,
    config,
    permissions,
}: {
    snapshots: SnapshotItem[];
    geofences: GeofenceItem[];
    events: GeofenceEventItem[];
    tripHistory: TripPointItem[];
    branches: BranchOption[];
    filters: { vehicle_id: number | null };
    config: { staleMinutes: number; mapStyleUrl: string; simulatorEnabled: boolean };
    permissions: { canManageDevices: boolean; canManageGeofences: boolean; canSimulate: boolean };
}) {
    const [activeTab, setActiveTab] = useState<'vehicles' | 'geofences' | 'history'>('vehicles');
    const [vehicleFilterInput, setVehicleFilterInput] = useState(filters.vehicle_id ? String(filters.vehicle_id) : '');

    const [deviceModalOpen, setDeviceModalOpen] = useState(false);
    const [geofenceModalOpen, setGeofenceModalOpen] = useState(false);
    const [simulateModalOpen, setSimulateModalOpen] = useState(false);

    const defaultBranchId = branches[0]?.id ? String(branches[0].id) : '';

    const deviceForm = useForm({
        provider_code: 'generic_json',
        device_uid: '',
        vehicle_id: '',
        branch_id: defaultBranchId,
        is_simulated: true,
    });

    const geofenceForm = useForm({
        branch_id: defaultBranchId,
        name: '',
        description: '',
        geometry_geojson: DEFAULT_POLYGON_GEOJSON,
    });

    const simulateForm = useForm({
        provider_code: snapshots[0]?.provider_code ?? 'generic_json',
        device_uid: snapshots[0]?.device_uid ?? '',
        latitude: '-5.1477',
        longitude: '119.4327',
        speed: '40',
        source_timestamp: '',
    });

    const applyFilter = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/monitoring', vehicleFilterInput.trim() ? { vehicle_id: vehicleFilterInput.trim() } : {}, { preserveState: true });
    };

    const submitDevice = (e: React.FormEvent) => {
        e.preventDefault();
        deviceForm.post('/monitoring/devices', {
            onSuccess: () => {
                setDeviceModalOpen(false);
                deviceForm.reset('device_uid', 'vehicle_id');
            },
        });
    };

    const submitGeofence = (e: React.FormEvent) => {
        e.preventDefault();
        geofenceForm.post('/monitoring/geofences', {
            onSuccess: () => {
                setGeofenceModalOpen(false);
                geofenceForm.reset('name', 'description');
            },
        });
    };

    const submitSimulate = (e: React.FormEvent) => {
        e.preventDefault();
        simulateForm.post('/monitoring/simulate', {
            onSuccess: () => setSimulateModalOpen(false),
        });
    };

    const actualCount = snapshots.filter((s) => s.freshness_status === 'actual').length;
    const staleCount = snapshots.filter((s) => s.freshness_status === 'stale').length;
    const simulatedCount = snapshots.filter((s) => s.is_simulated).length;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="GPS & Vehicle Monitoring" />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <FlashBanner />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold">GPS &amp; Vehicle Monitoring</h1>
                        <p className="text-muted-foreground text-sm">
                            Pemantauan posisi kendaraan, deteksi data stale (&gt; {config.staleMinutes} menit), histori perjalanan, dan geofence.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {permissions.canManageDevices && (
                            <Button size="sm" variant="outline" onClick={() => setDeviceModalOpen(true)}>
                                <Plus className="mr-1.5 h-4 w-4" />
                                Daftarkan Device GPS
                            </Button>
                        )}
                        {permissions.canManageGeofences && (
                            <Button size="sm" variant="outline" onClick={() => setGeofenceModalOpen(true)}>
                                <MapPin className="mr-1.5 h-4 w-4" />
                                Buat Geofence
                            </Button>
                        )}
                        {permissions.canSimulate && (
                            <Button size="sm" onClick={() => setSimulateModalOpen(true)}>
                                <Radio className="mr-1.5 h-4 w-4" />
                                Simulator Payload GPS
                            </Button>
                        )}
                    </div>
                </div>

                {simulatedCount > 0 && (
                    <Alert>
                        <Radio className="h-4 w-4" />
                        <AlertTitle>Penanda Sumber Data (SRS-XFR-006)</AlertTitle>
                        <AlertDescription className="text-xs">
                            Terdapat {simulatedCount} perangkat/titik berstatus <strong>SIMULASI</strong>. Data simulasi ditandai jelas dan tidak
                            diklaim sebagai sinyal GPS real-time produksi.
                        </AlertDescription>
                    </Alert>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Perangkat Terdaftar</CardDescription>
                            <CardTitle className="text-2xl">{snapshots.length}</CardTitle>
                        </CardHeader>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Lokasi Aktual (Fresh)</CardDescription>
                            <CardTitle className="text-2xl">{actualCount}</CardTitle>
                        </CardHeader>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Lokasi Stale</CardDescription>
                            <CardTitle className="text-2xl">{staleCount}</CardTitle>
                        </CardHeader>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Event Geofence Terbaru</CardDescription>
                            <CardTitle className="text-2xl">{events.length}</CardTitle>
                        </CardHeader>
                    </Card>
                </div>

                <MonitoringMap
                    snapshots={snapshots}
                    geofences={geofences}
                    tripHistory={tripHistory}
                    mapStyleUrl={config.mapStyleUrl}
                />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-2">
                        <Button
                            size="sm"
                            variant={activeTab === 'vehicles' ? 'default' : 'outline'}
                            onClick={() => setActiveTab('vehicles')}
                        >
                            Posisi Kendaraan ({snapshots.length})
                        </Button>
                        <Button
                            size="sm"
                            variant={activeTab === 'geofences' ? 'default' : 'outline'}
                            onClick={() => setActiveTab('geofences')}
                        >
                            Geofence ({geofences.length}) &amp; Event ({events.length})
                        </Button>
                        <Button
                            size="sm"
                            variant={activeTab === 'history' ? 'default' : 'outline'}
                            onClick={() => setActiveTab('history')}
                        >
                            Histori Perjalanan ({tripHistory.length})
                        </Button>
                    </div>

                    <form onSubmit={applyFilter} className="flex items-center gap-2">
                        <Input
                            type="number"
                            min={1}
                            placeholder="Filter Vehicle ID..."
                            value={vehicleFilterInput}
                            onChange={(e) => setVehicleFilterInput(e.target.value)}
                            className="h-8 w-44"
                        />
                        <Button type="submit" size="sm" variant="outline">
                            Filter
                        </Button>
                        {filters.vehicle_id !== null && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    setVehicleFilterInput('');
                                    router.get('/monitoring');
                                }}
                            >
                                Reset
                            </Button>
                        )}
                    </form>
                </div>

                {activeTab === 'vehicles' && (
                    <div className="space-y-3">
                        {snapshots.length === 0 ? (
                            <Card>
                                <CardHeader className="items-center text-center">
                                    <MapPin className="text-muted-foreground mb-2 h-8 w-8" />
                                    <CardTitle className="text-base">Belum ada perangkat GPS terdaftar</CardTitle>
                                    <CardDescription>
                                        Daftarkan pemetaan device GPS ke kendaraan untuk mulai menerima lokasi.
                                    </CardDescription>
                                </CardHeader>
                            </Card>
                        ) : (
                            snapshots.map((s) => (
                                <Card key={s.device_id}>
                                    <CardHeader className="pb-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <CardTitle className="text-base">
                                                    Vehicle #{s.vehicle_id} — {s.device_uid}
                                                </CardTitle>
                                                {s.freshness_status === 'no_data' && <Badge variant="outline">Belum Ada Data</Badge>}
                                                {s.freshness_status === 'actual' && <Badge variant="default">Aktual</Badge>}
                                                {s.freshness_status === 'stale' && <Badge variant="destructive">Stale</Badge>}
                                                {s.is_simulated && <Badge variant="secondary">SIMULASI</Badge>}
                                                <Badge variant="outline">{s.device_status}</Badge>
                                            </div>
                                            <span className="text-muted-foreground text-xs">
                                                {s.branch_name ?? `Cabang #${s.branch_id}`} • {s.provider_code}
                                            </span>
                                        </div>
                                        <CardDescription>
                                            Last seen: {s.last_seen_at ?? '-'} • Source timestamp: {s.source_timestamp ?? '-'} • Received:{' '}
                                            {s.received_at ?? '-'}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <div>
                                            Koordinat:{' '}
                                            {s.has_location ? `${s.latitude}, ${s.longitude}` : 'Data lokasi tidak tersedia'} • Kecepatan:{' '}
                                            {s.speed !== null ? `${s.speed} km/j` : '-'}
                                        </div>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                                setVehicleFilterInput(String(s.vehicle_id));
                                                setActiveTab('history');
                                                router.get('/monitoring', { vehicle_id: s.vehicle_id });
                                            }}
                                        >
                                            <Route className="mr-1 h-3.5 w-3.5" />
                                            Lihat Histori
                                        </Button>
                                    </CardContent>
                                </Card>
                            ))
                        )}
                    </div>
                )}

                {activeTab === 'geofences' && (
                    <div className="grid gap-4 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Daftar Geofence</CardTitle>
                                <CardDescription>Area virtual GeoJSON untuk memantau kendaraan masuk/keluar area.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-2 text-xs">
                                {geofences.length === 0 ? (
                                    <p className="text-muted-foreground">Belum ada geofence didefinisikan.</p>
                                ) : (
                                    geofences.map((gf) => (
                                        <div key={gf.id} className="flex items-center justify-between rounded border p-2.5">
                                            <div>
                                                <div className="font-medium">
                                                    {gf.name}{' '}
                                                    <Badge variant={gf.is_active ? 'default' : 'secondary'}>
                                                        {gf.is_active ? 'Aktif' : 'Nonaktif'}
                                                    </Badge>
                                                </div>
                                                <div className="text-muted-foreground">{gf.branch_name ?? `Cabang #${gf.branch_id}`}</div>
                                            </div>
                                            {permissions.canManageGeofences && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => router.post(`/monitoring/geofences/${gf.id}/toggle`)}
                                                >
                                                    {gf.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                                </Button>
                                            )}
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Geofence Events Terbaru</CardTitle>
                                <CardDescription>Catatan transisi masuk/keluar geofence untuk diteruskan ke notifikasi.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-2 text-xs">
                                {events.length === 0 ? (
                                    <p className="text-muted-foreground">Belum ada event geofence tercatat.</p>
                                ) : (
                                    events.map((ev) => (
                                        <div key={ev.id} className="flex items-center justify-between rounded border p-2.5">
                                            <div>
                                                <div className="flex items-center gap-1.5 font-medium">
                                                    <ShieldAlert className="h-3.5 w-3.5" />
                                                    Vehicle #{ev.vehicle_id} — {ev.geofence_name ?? 'Geofence'}
                                                    <Badge variant={ev.event_type === 'exited' ? 'destructive' : 'default'}>
                                                        {ev.event_type}
                                                    </Badge>
                                                    {ev.is_simulated && <Badge variant="secondary">SIMULASI</Badge>}
                                                </div>
                                                <div className="text-muted-foreground">
                                                    {ev.latitude}, {ev.longitude}
                                                </div>
                                            </div>
                                            <span className="text-muted-foreground">{ev.detected_at}</span>
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}

                {activeTab === 'history' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">
                                Histori Perjalanan {filters.vehicle_id ? `Vehicle #${filters.vehicle_id}` : ''}
                            </CardTitle>
                            <CardDescription>
                                {filters.vehicle_id
                                    ? 'Titik lokasi berurutan berdasarkan source_timestamp.'
                                    : 'Masukkan Vehicle ID pada filter di atas untuk menampilkan rute dan histori perjalanan.'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2 text-xs">
                            {tripHistory.length === 0 ? (
                                <p className="text-muted-foreground">Tidak ada titik histori untuk ditampilkan.</p>
                            ) : (
                                tripHistory.map((pt) => (
                                    <div key={pt.id} className="flex flex-wrap items-center justify-between rounded border px-3 py-2">
                                        <div>
                                            <strong>
                                                {pt.latitude}, {pt.longitude}
                                            </strong>{' '}
                                            • Kecepatan: {pt.speed ?? '-'} km/j
                                            {pt.is_simulated && ' [SIMULASI]'}
                                        </div>
                                        <span className="text-muted-foreground">
                                            Source: {pt.source_timestamp} • Received: {pt.received_at}
                                        </span>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* Dialog: Register GPS Device */}
                <Dialog open={deviceModalOpen} onOpenChange={setDeviceModalOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Daftarkan Perangkat GPS</DialogTitle>
                            <DialogDescription>Petakan identitas device GPS ke Vehicle ID dan cabang.</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitDevice} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="dev_provider">Provider Code</Label>
                                    <Input
                                        id="dev_provider"
                                        value={deviceForm.data.provider_code}
                                        onChange={(e) => deviceForm.setData('provider_code', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="dev_uid">Device UID</Label>
                                    <Input
                                        id="dev_uid"
                                        value={deviceForm.data.device_uid}
                                        onChange={(e) => deviceForm.setData('device_uid', e.target.value)}
                                        placeholder="GPS-MKS-001"
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="dev_vehicle">Vehicle ID</Label>
                                    <Input
                                        id="dev_vehicle"
                                        type="number"
                                        min={1}
                                        value={deviceForm.data.vehicle_id}
                                        onChange={(e) => deviceForm.setData('vehicle_id', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label>Cabang</Label>
                                    <Select value={deviceForm.data.branch_id} onValueChange={(v) => deviceForm.setData('branch_id', v)}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {branches.map((b) => (
                                                <SelectItem key={b.id} value={String(b.id)}>
                                                    {b.code} — {b.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={deviceForm.processing}>
                                    Simpan Device
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Create Geofence */}
                <Dialog open={geofenceModalOpen} onOpenChange={setGeofenceModalOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Buat Area Geofence</DialogTitle>
                            <DialogDescription>Masukkan nama area dan geometry GeoJSON (Polygon / Point + radius_meters).</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitGeofence} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="gf_name">Nama Area</Label>
                                    <Input
                                        id="gf_name"
                                        value={geofenceForm.data.name}
                                        onChange={(e) => geofenceForm.setData('name', e.target.value)}
                                        placeholder="Area Operasional Makassar"
                                        required
                                    />
                                </div>
                                <div>
                                    <Label>Cabang</Label>
                                    <Select value={geofenceForm.data.branch_id} onValueChange={(v) => geofenceForm.setData('branch_id', v)}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {branches.map((b) => (
                                                <SelectItem key={b.id} value={String(b.id)}>
                                                    {b.code} — {b.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div>
                                <Label htmlFor="gf_json">Geometry GeoJSON</Label>
                                <textarea
                                    id="gf_json"
                                    rows={7}
                                    className="border-input bg-background w-full rounded-md border p-2 font-mono text-xs"
                                    value={geofenceForm.data.geometry_geojson}
                                    onChange={(e) => geofenceForm.setData('geometry_geojson', e.target.value)}
                                    required
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={geofenceForm.processing}>
                                    Simpan Geofence
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Simulator Payload */}
                <Dialog open={simulateModalOpen} onOpenChange={setSimulateModalOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Simulator Payload GPS (Non-Produksi)</DialogTitle>
                            <DialogDescription>
                                Mengirim titik lokasi simulasi ke adapter GPS. Hasil akan ditandai SIMULASI.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitSimulate} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="sim_prov">Provider Code</Label>
                                    <Input
                                        id="sim_prov"
                                        value={simulateForm.data.provider_code}
                                        onChange={(e) => simulateForm.setData('provider_code', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="sim_uid">Device UID</Label>
                                    <Input
                                        id="sim_uid"
                                        value={simulateForm.data.device_uid}
                                        onChange={(e) => simulateForm.setData('device_uid', e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="sim_lat">Latitude</Label>
                                    <Input
                                        id="sim_lat"
                                        value={simulateForm.data.latitude}
                                        onChange={(e) => simulateForm.setData('latitude', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="sim_lng">Longitude</Label>
                                    <Input
                                        id="sim_lng"
                                        value={simulateForm.data.longitude}
                                        onChange={(e) => simulateForm.setData('longitude', e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="sim_spd">Kecepatan (km/j)</Label>
                                    <Input
                                        id="sim_spd"
                                        type="number"
                                        min={0}
                                        value={simulateForm.data.speed}
                                        onChange={(e) => simulateForm.setData('speed', e.target.value)}
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="sim_ts">Source Timestamp (opsional)</Label>
                                    <Input
                                        id="sim_ts"
                                        type="datetime-local"
                                        value={simulateForm.data.source_timestamp}
                                        onChange={(e) => simulateForm.setData('source_timestamp', e.target.value)}
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={simulateForm.processing}>
                                    Kirim Lokasi Simulasi
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
