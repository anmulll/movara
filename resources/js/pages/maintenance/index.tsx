import { FlashBanner } from '@/components/flash-banner';
import InputError from '@/components/input-error';
import { PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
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
import { CalendarClock, CheckCircle2, Gauge, PackagePlus, Play, Plus, ShieldBan, Wrench } from 'lucide-react';
import { useState } from 'react';

interface BranchOption {
    id: number;
    code: string;
    name: string;
}

interface TechnicianOption {
    id: number;
    name: string;
    branch_ids: number[];
}

interface ScheduleItem {
    id: number;
    vehicle_id: number;
    branch_id: number;
    branch_name: string | null;
    maintenance_type: string;
    interval_days: number | null;
    interval_km: number | null;
    due_date: string | null;
    due_odometer_km: number | null;
    last_known_odometer_km: number | null;
    status: string;
    notes: string | null;
}

interface SparePartUsageItem {
    id: number;
    part_code: string | null;
    part_name: string | null;
    unit: string | null;
    quantity: number;
    unit_cost: number;
    total_cost: number;
    notes: string | null;
}

interface WorkOrderItem {
    id: number;
    work_order_number: string;
    vehicle_id: number;
    branch_id: number;
    branch_name: string | null;
    maintenance_schedule_id: number | null;
    maintenance_type: string;
    source_type: string;
    title: string;
    description: string | null;
    priority: string;
    status: string;
    assigned_technician_id: number | null;
    technician_name: string | null;
    verified_by_name: string | null;
    opened_at: string | null;
    started_at: string | null;
    completed_at: string | null;
    verified_at: string | null;
    odometer_at_service: number | null;
    labor_cost: number;
    parts_cost: number;
    total_cost: number;
    downtime_minutes: number | null;
    inspection_passed: boolean | null;
    result_notes: string | null;
    can_execute: boolean;
    can_verify: boolean;
    can_manage: boolean;
    usages: SparePartUsageItem[];
}

interface SparePartItem {
    id: number;
    part_code: string;
    name: string;
    unit: string;
    default_unit_cost: number;
    is_active: boolean;
}

interface BlockedVehicleItem {
    vehicle_id: number;
    blocked: boolean;
    reasons: string[];
}

interface MaintenancePermissions {
    canManageSchedules: boolean;
    canManageWorkOrders: boolean;
    canExecute: boolean;
    canVerify: boolean;
    canManageSpareParts: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Perawatan & Bengkel', href: '/maintenance' },
];

const formatIdr = (amount: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount);

function maintenanceTypeLabel(type: string): string {
    const t = type.toLowerCase();
    if (t === 'preventive') return 'Servis Rutin';
    if (t === 'corrective') return 'Perbaikan';
    return type;
}

function priorityBorder(priority: string): string {
    const p = priority.toLowerCase();
    if (p === 'critical' || p === 'high') return 'border-l-4 border-l-rose-500';
    if (p === 'medium') return 'border-l-4 border-l-amber-500';
    return 'border-l-4 border-l-emerald-500';
}

export default function MaintenanceIndex({
    schedules,
    workOrders,
    spareParts,
    blockedVehicles,
    branches,
    technicians,
    filters,
    permissions,
}: {
    schedules: ScheduleItem[];
    workOrders: WorkOrderItem[];
    spareParts: SparePartItem[];
    blockedVehicles: BlockedVehicleItem[];
    branches: BranchOption[];
    technicians: TechnicianOption[];
    filters: { vehicle_id: number | null };
    permissions: MaintenancePermissions;
}) {
    const [activeTab, setActiveTab] = useState<'work_orders' | 'schedules' | 'spare_parts'>('work_orders');
    const [vehicleFilterInput, setVehicleFilterInput] = useState(filters.vehicle_id ? String(filters.vehicle_id) : '');

    // Modals
    const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
    const [odometerModalOpen, setOdometerModalOpen] = useState(false);
    const [workOrderModalOpen, setWorkOrderModalOpen] = useState(false);
    const [sparePartModalOpen, setSparePartModalOpen] = useState(false);

    const [assignTarget, setAssignTarget] = useState<WorkOrderItem | null>(null);
    const [usageTarget, setUsageTarget] = useState<WorkOrderItem | null>(null);
    const [completeTarget, setCompleteTarget] = useState<WorkOrderItem | null>(null);
    const [verifyTarget, setVerifyTarget] = useState<WorkOrderItem | null>(null);

    const defaultBranchId = branches[0]?.id ? String(branches[0].id) : '';

    const scheduleForm = useForm({
        vehicle_id: '',
        branch_id: defaultBranchId,
        maintenance_type: 'Servis Berkala',
        interval_days: '90',
        interval_km: '5000',
        last_service_odometer_km: '',
        due_date: '',
        due_odometer_km: '',
        last_known_odometer_km: '',
        notes: '',
    });

    const odometerForm = useForm({
        vehicle_id: '',
        odometer_km: '',
    });

    const workOrderForm = useForm({
        vehicle_id: '',
        branch_id: defaultBranchId,
        maintenance_schedule_id: '',
        maintenance_type: 'corrective',
        source_type: 'manual',
        title: '',
        description: '',
        priority: 'medium',
        assigned_technician_id: '',
        odometer_at_service: '',
        labor_cost: '0',
    });

    const sparePartForm = useForm({
        part_code: '',
        name: '',
        unit: 'pcs',
        default_unit_cost: '0',
    });

    const assignForm = useForm({
        assigned_technician_id: '',
    });

    const usageForm = useForm({
        spare_part_id: spareParts[0]?.id ? String(spareParts[0].id) : '',
        quantity: '1',
        unit_cost: spareParts[0]?.default_unit_cost ? String(spareParts[0].default_unit_cost) : '',
        notes: '',
    });

    const completeForm = useForm({
        labor_cost: '0',
        odometer_at_service: '',
        downtime_minutes: '',
        result_notes: '',
    });

    const verifyForm = useForm({
        inspection_passed: '1',
        notes: '',
    });

    const applyFilter = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/maintenance',
            vehicleFilterInput.trim() ? { vehicle_id: vehicleFilterInput.trim() } : {},
            { preserveState: true },
        );
    };

    const submitSchedule = (e: React.FormEvent) => {
        e.preventDefault();
        scheduleForm.post('/maintenance/schedules', {
            onSuccess: () => {
                setScheduleModalOpen(false);
                scheduleForm.reset();
            },
        });
    };

    const submitOdometer = (e: React.FormEvent) => {
        e.preventDefault();
        odometerForm.post('/maintenance/schedules/sync-odometer', {
            onSuccess: () => {
                setOdometerModalOpen(false);
                odometerForm.reset();
            },
        });
    };

    const submitWorkOrder = (e: React.FormEvent) => {
        e.preventDefault();
        workOrderForm.post('/maintenance/work-orders', {
            onSuccess: () => {
                setWorkOrderModalOpen(false);
                workOrderForm.reset();
            },
        });
    };

    const submitSparePart = (e: React.FormEvent) => {
        e.preventDefault();
        sparePartForm.post('/maintenance/spare-parts', {
            onSuccess: () => {
                setSparePartModalOpen(false);
                sparePartForm.reset();
            },
        });
    };

    const submitAssign = (e: React.FormEvent) => {
        e.preventDefault();
        if (!assignTarget) return;
        assignForm.post(`/maintenance/work-orders/${assignTarget.id}/assign`, {
            onSuccess: () => setAssignTarget(null),
        });
    };

    const submitUsage = (e: React.FormEvent) => {
        e.preventDefault();
        if (!usageTarget) return;
        usageForm.post(`/maintenance/work-orders/${usageTarget.id}/spare-parts`, {
            onSuccess: () => {
                setUsageTarget(null);
                usageForm.reset('quantity', 'notes');
            },
        });
    };

    const submitComplete = (e: React.FormEvent) => {
        e.preventDefault();
        if (!completeTarget) return;
        completeForm.post(`/maintenance/work-orders/${completeTarget.id}/complete`, {
            onSuccess: () => setCompleteTarget(null),
        });
    };

    const submitVerify = (e: React.FormEvent) => {
        e.preventDefault();
        if (!verifyTarget) return;
        verifyForm.transform((data) => ({
            inspection_passed: data.inspection_passed === '1',
            notes: data.notes,
        }));
        verifyForm.post(`/maintenance/work-orders/${verifyTarget.id}/verify`, {
            onSuccess: () => setVerifyTarget(null),
        });
    };

    const openWorkOrdersFromSchedule = (s: ScheduleItem) => {
        workOrderForm.setData({
            vehicle_id: String(s.vehicle_id),
            branch_id: String(s.branch_id),
            maintenance_schedule_id: String(s.id),
            maintenance_type: 'preventive',
            source_type: 'schedule',
            title: `Preventive: ${s.maintenance_type}`,
            description: s.notes ?? '',
            priority: s.status === 'due' ? 'high' : 'medium',
            assigned_technician_id: '',
            odometer_at_service: s.last_known_odometer_km !== null ? String(s.last_known_odometer_km) : '',
            labor_cost: '0',
        });
        setWorkOrderModalOpen(true);
    };

    const dueCount = schedules.filter((s) => s.status === 'due').length;
    const upcomingCount = schedules.filter((s) => s.status === 'upcoming').length;
    const openWoCount = workOrders.filter((w) => ['open', 'in_progress', 'completed'].includes(w.status)).length;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Perawatan & Bengkel Armada" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Perawatan & Bengkel Armada"
                    description="Kelola jadwal servis rutin, tugas bengkel, pemakaian suku cadang, biaya perawatan, serta status kelayakan kendaraan."
                    actions={
                        <>
                            {permissions.canManageSchedules && (
                                <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setScheduleModalOpen(true)}>
                                    <CalendarClock className="size-4" />
                                    Jadwal Servis Rutin
                                </Button>
                            )}
                            {(permissions.canManageSchedules || permissions.canExecute) && (
                                <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setOdometerModalOpen(true)}>
                                    <Gauge className="size-4" />
                                    Perbarui Odometer
                                </Button>
                            )}
                            {permissions.canManageWorkOrders && (
                                <Button size="sm" className="rounded-xl" onClick={() => setWorkOrderModalOpen(true)}>
                                    <Plus className="size-4" />
                                    Buat Tugas Servis
                                </Button>
                            )}
                            {permissions.canManageSpareParts && (
                                <Button size="sm" variant="secondary" className="rounded-xl" onClick={() => setSparePartModalOpen(true)}>
                                    <PackagePlus className="size-4" />
                                    Suku Cadang
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard label="Jadwal Jatuh Tempo" value={dueCount} icon={CalendarClock} />
                    <StatCard label="Jadwal Mendatang" value={upcomingCount} icon={CheckCircle2} />
                    <StatCard label="Tugas Servis Aktif" value={openWoCount} icon={Wrench} />
                    <StatCard label="Unit Diblokir" value={blockedVehicles.length} icon={ShieldBan} />
                </div>

                {/* Alert Kendaraan Terblokir */}
                {blockedVehicles.length > 0 && (
                    <Alert variant="destructive" className="rounded-2xl">
                        <ShieldBan className="h-4 w-4" />
                        <AlertTitle>Blokir Kelayakan Sewa Aktif ({blockedVehicles.length} unit)</AlertTitle>
                        <AlertDescription className="mt-1 space-y-1 text-xs">
                            {blockedVehicles.map((bv) => (
                                <div key={bv.vehicle_id}>
                                    <strong>Unit #{bv.vehicle_id}:</strong> {bv.reasons.join(' • ')}
                                </div>
                            ))}
                        </AlertDescription>
                    </Alert>
                )}

                {/* Filter & Tab */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="border-border bg-muted/40 inline-flex flex-wrap gap-1 rounded-xl border p-1">
                        <Button
                            size="sm"
                            className="rounded-lg"
                            variant={activeTab === 'work_orders' ? 'default' : 'ghost'}
                            onClick={() => setActiveTab('work_orders')}
                        >
                            Tugas Servis &amp; Riwayat ({workOrders.length})
                        </Button>
                        <Button
                            size="sm"
                            className="rounded-lg"
                            variant={activeTab === 'schedules' ? 'default' : 'ghost'}
                            onClick={() => setActiveTab('schedules')}
                        >
                            Jadwal Servis Rutin ({schedules.length})
                        </Button>
                        <Button
                            size="sm"
                            className="rounded-lg"
                            variant={activeTab === 'spare_parts' ? 'default' : 'ghost'}
                            onClick={() => setActiveTab('spare_parts')}
                        >
                            Katalog Suku Cadang ({spareParts.length})
                        </Button>
                    </div>

                    <form onSubmit={applyFilter} className="flex items-center gap-2">
                        <Input
                            aria-label="Filter berdasarkan ID Unit"
                            type="number"
                            min={1}
                            placeholder="Filter ID Unit..."
                            value={vehicleFilterInput}
                            onChange={(e) => setVehicleFilterInput(e.target.value)}
                            className="h-9 w-44 rounded-xl"
                        />
                        <Button type="submit" size="sm" variant="outline" className="rounded-xl">
                            Filter
                        </Button>
                        {filters.vehicle_id !== null && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="rounded-xl"
                                onClick={() => {
                                    setVehicleFilterInput('');
                                    router.get('/maintenance');
                                }}
                            >
                                Reset
                            </Button>
                        )}
                    </form>
                </div>

                {/* Tab Work Orders */}
                {activeTab === 'work_orders' && (
                    <div className="space-y-3">
                        {workOrders.length === 0 ? (
                            <Card className="rounded-2xl">
                                <CardHeader className="items-center text-center">
                                    <Wrench className="text-muted-foreground mb-2 h-8 w-8" />
                                    <CardTitle className="text-base">Belum ada tugas servis bengkel</CardTitle>
                                    <CardDescription>
                                        Buat tugas servis dari jadwal rutin atau dari laporan kerusakan/inspeksi kendaraan.
                                    </CardDescription>
                                </CardHeader>
                            </Card>
                        ) : (
                            workOrders.map((wo) => (
                                <Card key={wo.id} className={`rounded-2xl ${priorityBorder(wo.priority)}`}>
                                    <CardHeader className="pb-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <CardTitle className="text-base">
                                                    <span className="font-mono text-sm">{wo.work_order_number}</span> — {wo.title}
                                                </CardTitle>
                                                <StatusBadge status={wo.status} />
                                                <Badge variant="outline" className="rounded-lg">
                                                    {maintenanceTypeLabel(wo.maintenance_type)}
                                                </Badge>
                                                <StatusBadge status={wo.priority} />
                                                {wo.status === 'verified' && wo.inspection_passed === false && (
                                                    <Badge variant="destructive">Gagal Inspeksi</Badge>
                                                )}
                                            </div>
                                            <span className="text-muted-foreground text-xs">Dibuka: {wo.opened_at}</span>
                                        </div>
                                        <CardDescription>
                                            Unit #{wo.vehicle_id} • {wo.branch_name ?? `Cabang #${wo.branch_id}`} • Teknisi:{' '}
                                            {wo.technician_name ?? 'Belum ditugaskan'}
                                            {wo.odometer_at_service !== null ? ` • Odometer: ${wo.odometer_at_service.toLocaleString('id-ID')} km` : ''}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-3 text-xs">
                                        {wo.description && <p className="text-muted-foreground">{wo.description}</p>}

                                        <div className="bg-muted/40 grid gap-2 rounded-xl p-3 sm:grid-cols-4">
                                            <div>
                                                <span className="text-muted-foreground block">Biaya Jasa</span>
                                                <span className="font-medium tabular-nums">{formatIdr(wo.labor_cost)}</span>
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground block">Biaya Suku Cadang</span>
                                                <span className="font-medium tabular-nums">{formatIdr(wo.parts_cost)}</span>
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground block">Total Biaya</span>
                                                <span className="font-semibold tabular-nums">{formatIdr(wo.total_cost)}</span>
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground block">Waktu Nonaktif</span>
                                                <span className="font-medium tabular-nums">
                                                    {wo.downtime_minutes !== null ? `${wo.downtime_minutes} menit` : '-'}
                                                </span>
                                            </div>
                                        </div>

                                        {wo.usages.length > 0 && (
                                            <div className="space-y-1.5">
                                                <span className="font-medium">Pemakaian Suku Cadang:</span>
                                                <div className="grid gap-1.5 sm:grid-cols-2">
                                                    {wo.usages.map((u) => (
                                                        <div key={u.id} className="bg-muted/50 flex justify-between rounded-lg px-2.5 py-1.5">
                                                            <span>
                                                                {u.part_code} — {u.part_name} ({u.quantity} {u.unit})
                                                            </span>
                                                            <span className="font-medium tabular-nums">{formatIdr(u.total_cost)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {wo.result_notes && (
                                            <div className="border-t pt-2">
                                                <strong>Catatan Hasil:</strong> {wo.result_notes}
                                            </div>
                                        )}

                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {wo.can_manage && ['open', 'in_progress', 'completed'].includes(wo.status) && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="rounded-xl"
                                                    onClick={() => {
                                                        setAssignTarget(wo);
                                                        assignForm.setData(
                                                            'assigned_technician_id',
                                                            wo.assigned_technician_id ? String(wo.assigned_technician_id) : '',
                                                        );
                                                    }}
                                                >
                                                    Tugaskan Teknisi
                                                </Button>
                                            )}

                                            {wo.can_execute && wo.status === 'open' && (
                                                <Button
                                                    size="sm"
                                                    variant="secondary"
                                                    className="rounded-xl"
                                                    onClick={() => router.post(`/maintenance/work-orders/${wo.id}/start`)}
                                                >
                                                    <Play className="mr-1 h-3.5 w-3.5" />
                                                    Mulai Kerjakan
                                                </Button>
                                            )}

                                            {wo.can_execute && ['open', 'in_progress'].includes(wo.status) && (
                                                <>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="rounded-xl"
                                                        onClick={() => {
                                                            setUsageTarget(wo);
                                                            const first = spareParts[0];
                                                            usageForm.setData({
                                                                spare_part_id: first ? String(first.id) : '',
                                                                quantity: '1',
                                                                unit_cost: first ? String(first.default_unit_cost) : '',
                                                                notes: '',
                                                            });
                                                        }}
                                                    >
                                                        + Suku Cadang
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        className="rounded-xl"
                                                        onClick={() => {
                                                            setCompleteTarget(wo);
                                                            completeForm.setData({
                                                                labor_cost: String(wo.labor_cost),
                                                                odometer_at_service:
                                                                    wo.odometer_at_service !== null ? String(wo.odometer_at_service) : '',
                                                                downtime_minutes: '',
                                                                result_notes: wo.result_notes ?? '',
                                                            });
                                                        }}
                                                    >
                                                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                                                        Selesaikan
                                                    </Button>
                                                </>
                                            )}

                                            {wo.can_verify && wo.status === 'completed' && (
                                                <Button
                                                    size="sm"
                                                    className="rounded-xl"
                                                    onClick={() => {
                                                        setVerifyTarget(wo);
                                                        verifyForm.setData({ inspection_passed: '1', notes: '' });
                                                    }}
                                                >
                                                    Verifikasi Kelayakan
                                                </Button>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            ))
                        )}
                    </div>
                )}

                {/* Tab Jadwal Preventive */}
                {activeTab === 'schedules' && (
                    <div className="space-y-3">
                        {schedules.length === 0 ? (
                            <Card className="rounded-2xl">
                                <CardHeader className="items-center text-center">
                                    <CalendarClock className="text-muted-foreground mb-2 h-8 w-8" />
                                    <CardTitle className="text-base">Belum ada jadwal servis rutin</CardTitle>
                                    <CardDescription>
                                        Tambahkan jadwal berdasarkan tanggal dan/atau jarak tempuh kendaraan.
                                    </CardDescription>
                                </CardHeader>
                            </Card>
                        ) : (
                            schedules.map((s) => (
                                <Card key={s.id} className="rounded-2xl">
                                    <CardHeader className="pb-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <CardTitle className="text-base">
                                                    Unit #{s.vehicle_id} — {s.maintenance_type}
                                                </CardTitle>
                                                <StatusBadge status={s.status} />
                                            </div>
                                            <span className="text-muted-foreground text-xs">{s.branch_name ?? `Cabang #${s.branch_id}`}</span>
                                        </div>
                                        <CardDescription>
                                            Target Tanggal: {s.due_date ?? '-'} • Target Odometer:{' '}
                                            {s.due_odometer_km !== null ? `${s.due_odometer_km.toLocaleString('id-ID')} km` : '-'} • Odometer Terakhir:{' '}
                                            {s.last_known_odometer_km !== null ? `${s.last_known_odometer_km.toLocaleString('id-ID')} km` : '-'}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <div className="text-muted-foreground">
                                            Interval: {s.interval_days ? `${s.interval_days} hari` : '-'}{' '}
                                            {s.interval_km ? `/ ${s.interval_km.toLocaleString('id-ID')} km` : ''}
                                            {s.notes ? ` • ${s.notes}` : ''}
                                        </div>
                                        {permissions.canManageWorkOrders && !['completed', 'cancelled'].includes(s.status) && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="rounded-xl"
                                                onClick={() => openWorkOrdersFromSchedule(s)}
                                            >
                                                Buat Tugas Servis
                                            </Button>
                                        )}
                                    </CardContent>
                                </Card>
                            ))
                        )}
                    </div>
                )}

                {/* Tab Spareparts */}
                {activeTab === 'spare_parts' && (
                    <Card className="rounded-2xl">
                        <CardHeader>
                            <CardTitle className="text-base">Katalog Suku Cadang</CardTitle>
                            <CardDescription>
                                Daftar suku cadang yang tersedia untuk dicatat pada tugas servis bengkel.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {spareParts.length === 0 ? (
                                <p className="text-muted-foreground text-sm">Belum ada suku cadang terdaftar.</p>
                            ) : (
                                <div className="divide-y text-sm">
                                    {spareParts.map((part) => (
                                        <div key={part.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                                            <div>
                                                <span className="font-mono font-medium">{part.part_code}</span> — {part.name} ({part.unit})
                                            </div>
                                            <div className="flex items-center gap-2.5">
                                                <span className="tabular-nums">{formatIdr(part.default_unit_cost)}</span>
                                                <Badge variant={part.is_active ? 'default' : 'secondary'}>
                                                    {part.is_active ? 'Aktif' : 'Nonaktif'}
                                                </Badge>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* Dialog: Buat Jadwal Preventive */}
                <Dialog open={scheduleModalOpen} onOpenChange={setScheduleModalOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Buat Jadwal Preventive Maintenance</DialogTitle>
                            <DialogDescription>Isi target tanggal/interval hari dan/atau target odometer.</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitSchedule} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="sch_vehicle">Vehicle ID</Label>
                                    <Input
                                        id="sch_vehicle"
                                        type="number"
                                        min={1}
                                        value={scheduleForm.data.vehicle_id}
                                        onChange={(e) => scheduleForm.setData('vehicle_id', e.target.value)}
                                        required
                                    />
                                    <InputError message={scheduleForm.errors.vehicle_id} />
                                </div>
                                <div>
                                    <Label>Cabang</Label>
                                    <Select
                                        value={scheduleForm.data.branch_id}
                                        onValueChange={(v) => scheduleForm.setData('branch_id', v)}
                                    >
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
                                </div>
                            </div>
                            <div>
                                <Label htmlFor="sch_type">Jenis Maintenance</Label>
                                <Input
                                    id="sch_type"
                                    value={scheduleForm.data.maintenance_type}
                                    onChange={(e) => scheduleForm.setData('maintenance_type', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="sch_due_date">Target Tanggal (opsional)</Label>
                                    <Input
                                        id="sch_due_date"
                                        type="date"
                                        value={scheduleForm.data.due_date}
                                        onChange={(e) => scheduleForm.setData('due_date', e.target.value)}
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="sch_int_days">Interval Hari</Label>
                                    <Input
                                        id="sch_int_days"
                                        type="number"
                                        min={1}
                                        value={scheduleForm.data.interval_days}
                                        onChange={(e) => scheduleForm.setData('interval_days', e.target.value)}
                                    />
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="sch_due_km">Target Odometer (km)</Label>
                                    <Input
                                        id="sch_due_km"
                                        type="number"
                                        step="0.1"
                                        value={scheduleForm.data.due_odometer_km}
                                        onChange={(e) => scheduleForm.setData('due_odometer_km', e.target.value)}
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="sch_cur_km">Odometer Saat Ini (km)</Label>
                                    <Input
                                        id="sch_cur_km"
                                        type="number"
                                        step="0.1"
                                        value={scheduleForm.data.last_known_odometer_km}
                                        onChange={(e) => scheduleForm.setData('last_known_odometer_km', e.target.value)}
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={scheduleForm.processing}>
                                    {scheduleForm.processing ? 'Menyimpan...' : 'Simpan Jadwal'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Sync Odometer */}
                <Dialog open={odometerModalOpen} onOpenChange={setOdometerModalOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Perbarui Odometer Kendaraan</DialogTitle>
                            <DialogDescription>
                                Mengevaluasi ulang status jadwal preventive (upcoming / due) berdasarkan kilometer terbaru.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitOdometer} className="space-y-3">
                            <div>
                                <Label htmlFor="odo_vehicle">Vehicle ID</Label>
                                <Input
                                    id="odo_vehicle"
                                    type="number"
                                    min={1}
                                    value={odometerForm.data.vehicle_id}
                                    onChange={(e) => odometerForm.setData('vehicle_id', e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <Label htmlFor="odo_km">Odometer Terbaru (km)</Label>
                                <Input
                                    id="odo_km"
                                    type="number"
                                    step="0.1"
                                    min={0}
                                    value={odometerForm.data.odometer_km}
                                    onChange={(e) => odometerForm.setData('odometer_km', e.target.value)}
                                    required
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={odometerForm.processing}>
                                    {odometerForm.processing ? 'Memproses...' : 'Evaluasi Jadwal'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Buat Work Order */}
                <Dialog open={workOrderModalOpen} onOpenChange={setWorkOrderModalOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Buat Work Order Maintenance</DialogTitle>
                            <DialogDescription>
                                Kendaraan dengan work order aktif otomatis diblokir dari penyewaan sampai diverifikasi layak.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitWorkOrder} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="wo_vehicle">Vehicle ID</Label>
                                    <Input
                                        id="wo_vehicle"
                                        type="number"
                                        min={1}
                                        value={workOrderForm.data.vehicle_id}
                                        onChange={(e) => workOrderForm.setData('vehicle_id', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label>Cabang</Label>
                                    <Select
                                        value={workOrderForm.data.branch_id}
                                        onValueChange={(v) => workOrderForm.setData('branch_id', v)}
                                    >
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
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label>Jenis</Label>
                                    <Select
                                        value={workOrderForm.data.maintenance_type}
                                        onValueChange={(v) => workOrderForm.setData('maintenance_type', v)}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="preventive">Servis Rutin</SelectItem>
                                            <SelectItem value="corrective">Perbaikan</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Prioritas</Label>
                                    <Select value={workOrderForm.data.priority} onValueChange={(v) => workOrderForm.setData('priority', v)}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="low">Rendah</SelectItem>
                                            <SelectItem value="medium">Sedang</SelectItem>
                                            <SelectItem value="high">Tinggi</SelectItem>
                                            <SelectItem value="critical">Kritis</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div>
                                <Label htmlFor="wo_title">Judul Pekerjaan</Label>
                                <Input
                                    id="wo_title"
                                    value={workOrderForm.data.title}
                                    onChange={(e) => workOrderForm.setData('title', e.target.value)}
                                    placeholder="Mis. Penggantian kampas rem depan"
                                    required
                                />
                            </div>
                            <div>
                                <Label htmlFor="wo_desc">Deskripsi Kerusakan / Pekerjaan</Label>
                                <Input
                                    id="wo_desc"
                                    value={workOrderForm.data.description}
                                    onChange={(e) => workOrderForm.setData('description', e.target.value)}
                                />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label>Teknisi (opsional)</Label>
                                    <Select
                                        value={workOrderForm.data.assigned_technician_id}
                                        onValueChange={(v) => workOrderForm.setData('assigned_technician_id', v)}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Pilih teknisi" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {technicians.map((t) => (
                                                <SelectItem key={t.id} value={String(t.id)}>
                                                    {t.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label htmlFor="wo_labor">Estimasi Biaya Jasa (IDR)</Label>
                                    <Input
                                        id="wo_labor"
                                        type="number"
                                        min={0}
                                        value={workOrderForm.data.labor_cost}
                                        onChange={(e) => workOrderForm.setData('labor_cost', e.target.value)}
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={workOrderForm.processing}>
                                    {workOrderForm.processing ? 'Menyimpan...' : 'Simpan Work Order'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Assign Teknisi */}
                <Dialog open={assignTarget !== null} onOpenChange={(o) => !o && setAssignTarget(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Tugaskan Teknisi — {assignTarget?.work_order_number}</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={submitAssign} className="space-y-3">
                            <div>
                                <Label>Teknisi</Label>
                                <Select
                                    value={assignForm.data.assigned_technician_id}
                                    onValueChange={(v) => assignForm.setData('assigned_technician_id', v)}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Pilih teknisi" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {technicians.map((t) => (
                                            <SelectItem key={t.id} value={String(t.id)}>
                                                {t.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={assignForm.processing}>
                                    Simpan Penugasan
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Tambah Sparepart Usage */}
                <Dialog open={usageTarget !== null} onOpenChange={(o) => !o && setUsageTarget(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Catat Pemakaian Sparepart — {usageTarget?.work_order_number}</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={submitUsage} className="space-y-3">
                            <div>
                                <Label>Sparepart</Label>
                                <Select
                                    value={usageForm.data.spare_part_id}
                                    onValueChange={(v) => {
                                        const selected = spareParts.find((p) => String(p.id) === v);
                                        usageForm.setData({
                                            ...usageForm.data,
                                            spare_part_id: v,
                                            unit_cost: selected ? String(selected.default_unit_cost) : usageForm.data.unit_cost,
                                        });
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Pilih sparepart" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {spareParts
                                            .filter((p) => p.is_active)
                                            .map((p) => (
                                                <SelectItem key={p.id} value={String(p.id)}>
                                                    {p.part_code} — {p.name} ({formatIdr(p.default_unit_cost)})
                                                </SelectItem>
                                            ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="usg_qty">Jumlah</Label>
                                    <Input
                                        id="usg_qty"
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        value={usageForm.data.quantity}
                                        onChange={(e) => usageForm.setData('quantity', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="usg_cost">Harga Satuan (IDR)</Label>
                                    <Input
                                        id="usg_cost"
                                        type="number"
                                        min={0}
                                        value={usageForm.data.unit_cost}
                                        onChange={(e) => usageForm.setData('unit_cost', e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                            <div>
                                <Label htmlFor="usg_notes">Catatan</Label>
                                <Input
                                    id="usg_notes"
                                    value={usageForm.data.notes}
                                    onChange={(e) => usageForm.setData('notes', e.target.value)}
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={usageForm.processing}>
                                    Simpan Pemakaian
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Selesaikan Work Order */}
                <Dialog open={completeTarget !== null} onOpenChange={(o) => !o && setCompleteTarget(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Selesaikan Pekerjaan — {completeTarget?.work_order_number}</DialogTitle>
                            <DialogDescription>
                                Setelah selesai dikerjakan teknisi, admin/manager masih harus melakukan verifikasi kelayakan.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitComplete} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="cmp_labor">Biaya Jasa Final (IDR)</Label>
                                    <Input
                                        id="cmp_labor"
                                        type="number"
                                        min={0}
                                        value={completeForm.data.labor_cost}
                                        onChange={(e) => completeForm.setData('labor_cost', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="cmp_odo">Odometer Saat Servis (km)</Label>
                                    <Input
                                        id="cmp_odo"
                                        type="number"
                                        step="0.1"
                                        min={0}
                                        value={completeForm.data.odometer_at_service}
                                        onChange={(e) => completeForm.setData('odometer_at_service', e.target.value)}
                                    />
                                </div>
                            </div>
                            <div>
                                <Label htmlFor="cmp_notes">Catatan Hasil Pekerjaan</Label>
                                <Input
                                    id="cmp_notes"
                                    value={completeForm.data.result_notes}
                                    onChange={(e) => completeForm.setData('result_notes', e.target.value)}
                                    required
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={completeForm.processing}>
                                    Tandai Selesai
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Verifikasi Kelayakan */}
                <Dialog open={verifyTarget !== null} onOpenChange={(o) => !o && setVerifyTarget(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Verifikasi Kelayakan — {verifyTarget?.work_order_number}</DialogTitle>
                            <DialogDescription>
                                Kendaraan hanya lepas dari blokir maintenance jika dinyatakan lolos inspeksi kelayakan.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitVerify} className="space-y-3">
                            <div>
                                <Label>Hasil Pemeriksaan</Label>
                                <Select
                                    value={verifyForm.data.inspection_passed}
                                    onValueChange={(v) => verifyForm.setData('inspection_passed', v)}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="1">Lolos Inspeksi (Layak Sewa)</SelectItem>
                                        <SelectItem value="0">Gagal Inspeksi (Tetap Blokir)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label htmlFor="ver_notes">Catatan Verifikasi</Label>
                                <Input
                                    id="ver_notes"
                                    value={verifyForm.data.notes}
                                    onChange={(e) => verifyForm.setData('notes', e.target.value)}
                                    placeholder="Catatan pemeriksaan akhir..."
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={verifyForm.processing}>
                                    Simpan Verifikasi
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                {/* Dialog: Tambah Sparepart Master */}
                <Dialog open={sparePartModalOpen} onOpenChange={setSparePartModalOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Tambah Sparepart ke Katalog</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={submitSparePart} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="sp_code">Kode Sparepart</Label>
                                    <Input
                                        id="sp_code"
                                        value={sparePartForm.data.part_code}
                                        onChange={(e) => sparePartForm.setData('part_code', e.target.value)}
                                        placeholder="OLI-001"
                                        required
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="sp_unit">Satuan</Label>
                                    <Input
                                        id="sp_unit"
                                        value={sparePartForm.data.unit}
                                        onChange={(e) => sparePartForm.setData('unit', e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                            <div>
                                <Label htmlFor="sp_name">Nama Sparepart</Label>
                                <Input
                                    id="sp_name"
                                    value={sparePartForm.data.name}
                                    onChange={(e) => sparePartForm.setData('name', e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <Label htmlFor="sp_cost">Harga Default (IDR)</Label>
                                <Input
                                    id="sp_cost"
                                    type="number"
                                    min={0}
                                    value={sparePartForm.data.default_unit_cost}
                                    onChange={(e) => sparePartForm.setData('default_unit_cost', e.target.value)}
                                    required
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={sparePartForm.processing}>
                                    Simpan Sparepart
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </AppLayout>
    );
}
