import { MOVARA_EASE } from '@/components/motion-primitives';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { type LucideIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';

export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: MOVARA_EASE }}
            className={cn('mx-auto flex h-full w-full max-w-[1600px] flex-1 flex-col gap-6 p-4 md:p-6', className)}
        >
            {children}
        </motion.div>
    );
}

export function PageHeader({
    title,
    description,
    actions,
    badge,
}: {
    title: string;
    description?: string;
    actions?: ReactNode;
    badge?: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-semibold tracking-tight md:text-[27px]">{title}</h1>
                    {badge}
                </div>
                {description && <p className="text-muted-foreground text-sm">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </div>
    );
}

export function StatCard({
    label,
    value,
    icon: Icon,
    note,
    className,
}: {
    label: string;
    value: ReactNode;
    icon?: LucideIcon;
    note?: ReactNode;
    className?: string;
}) {
    return (
        <Card className={cn('metric-card-surface movara-accent-strip interactive-card', className)}>
            <CardHeader className="pb-2">
                {Icon && (
                    <div className="bg-muted text-muted-foreground mb-2 flex size-8 items-center justify-center rounded-lg border">
                        <Icon className="size-4" />
                    </div>
                )}
                <CardDescription>{label}</CardDescription>
                <CardTitle className="text-2xl font-semibold tracking-tight tabular-nums">{value}</CardTitle>
            </CardHeader>
            {note && <CardContent className="text-muted-foreground text-xs">{note}</CardContent>}
        </Card>
    );
}

type StatusTone = 'good' | 'warn' | 'bad' | 'info' | 'neutral';

const TONE_CLASSES: Record<StatusTone, string> = {
    good: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
    warn: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400',
    bad: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-400',
    info: 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400',
    neutral: 'border-border bg-muted text-muted-foreground',
};

export function resolveStatusTone(value: string): StatusTone {
    const normalized = String(value ?? '').trim().toLowerCase();
    if (
        [
            'active',
            'paid',
            'verified',
            'approved',
            'confirmed',
            'completed',
            'low',
            'available',
            'proceed',
            'passed',
            'entered',
            'scheduled',
        ].includes(normalized)
    ) {
        return 'good';
    }
    if (
        [
            'pending',
            'pending_payment',
            'pending_review',
            'in_progress',
            'medium',
            'booked',
            'on_hold',
            'maintenance',
            'minor_damage',
            'additional_verification',
            'requested',
        ].includes(normalized)
    ) {
        return 'warn';
    }
    if (
        [
            'failed',
            'rejected',
            'cancelled',
            'expired',
            'high',
            'critical',
            'lost',
            'quarantined',
            'suspended',
            'blacklisted',
            'transaction_hold',
            'manual_review',
            'exited',
            'overdue',
        ].includes(normalized)
    ) {
        return 'bad';
    }
    if (['rented', 'info', 'refunded', 'draft'].includes(normalized)) {
        return 'info';
    }
    return 'neutral';
}

const STATUS_LABELS: Record<string, string> = {
    active: 'Aktif',
    inactive: 'Nonaktif',
    paid: 'Lunas',
    unpaid: 'Belum Dibayar',
    pending: 'Menunggu',
    pending_payment: 'Menunggu Pembayaran',
    pending_review: 'Menunggu Tinjauan',
    verified: 'Terverifikasi',
    unverified: 'Belum Terverifikasi',
    approved: 'Disetujui',
    confirmed: 'Terkonfirmasi',
    completed: 'Selesai',
    in_progress: 'Sedang Berjalan',
    available: 'Tersedia',
    booked: 'Dipesan',
    rented: 'Sedang Disewa',
    maintenance: 'Dalam Perawatan',
    scheduled: 'Terjadwal',
    overdue: 'Terlambat',
    cancelled: 'Dibatalkan',
    rejected: 'Ditolak',
    failed: 'Gagal',
    expired: 'Kedaluwarsa',
    passed: 'Lolos',
    low: 'Rendah',
    medium: 'Sedang',
    high: 'Tinggi',
    critical: 'Kritis',
    proceed: 'Lanjutkan',
    additional_verification: 'Verifikasi Tambahan',
    transaction_hold: 'Ditahan Sementara',
    manual_review: 'Perlu Tinjauan',
    minor_damage: 'Kerusakan Ringan',
    major_damage: 'Kerusakan Berat',
    good: 'Baik',
    on_hold: 'Ditahan',
    requested: 'Diminta',
    suspended: 'Ditangguhkan',
    blacklisted: 'Diblokir',
    quarantined: 'Dikuarantina',
    lost: 'Hilang',
    refunded: 'Dikembalikan',
    draft: 'Draf',
    entered: 'Masuk Area',
    exited: 'Keluar Area',
    info: 'Info',
};

export function StatusBadge({
    status,
    label,
    tone,
    className,
}: {
    status: string;
    label?: string;
    tone?: StatusTone;
    className?: string;
}) {
    const resolved = tone ?? resolveStatusTone(status);
    const normalized = String(status ?? '').trim().toLowerCase();
    const displayLabel = label ?? STATUS_LABELS[normalized] ?? status;
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
                TONE_CLASSES[resolved],
                className,
            )}
        >
            <span className="size-1.5 rounded-full bg-current" />
            <span>{displayLabel}</span>
        </span>
    );
}

export function DataTableShell({
    title,
    description,
    actions,
    children,
    className,
}: {
    title?: string;
    description?: string;
    actions?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        <Card className={cn('overflow-hidden', className)}>
            {(title || description || actions) && (
                <CardHeader className="border-border flex flex-col gap-2 border-b sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        {title && <CardTitle className="text-base">{title}</CardTitle>}
                        {description && <CardDescription className="mt-0.5 text-xs">{description}</CardDescription>}
                    </div>
                    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
                </CardHeader>
            )}
            <div className="overflow-x-auto">{children}</div>
        </Card>
    );
}

export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="bg-muted text-muted-foreground mb-3 flex size-11 items-center justify-center rounded-xl border">
                <Icon className="size-5" />
            </div>
            <p className="text-sm font-semibold">{title}</p>
            <p className="text-muted-foreground mt-1 max-w-md text-xs leading-relaxed">{description}</p>
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}

export interface DonutSegment {
    label: string;
    value: number;
    color: string;
}

export function DonutChart({
    segments,
    centerLabel = 'Total',
}: {
    segments: DonutSegment[];
    centerLabel?: string;
}) {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const total = segments.reduce((sum, s) => sum + s.value, 0);
    const safeTotal = total || 1;
    const radius = 56;
    const circumference = 2 * Math.PI * radius;

    let cumulative = 0;
    const activeSegment = activeIndex !== null ? segments[activeIndex] : null;

    return (
        <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
            <div className="relative flex size-40 shrink-0 items-center justify-center">
                <svg viewBox="0 0 140 140" className="size-full -rotate-90">
                    <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--muted)" strokeWidth="16" />
                    {segments.map((seg, idx) => {
                        const fraction = seg.value / safeTotal;
                        const dash = fraction * circumference;
                        const offset = -cumulative * circumference;
                        cumulative += fraction;
                        const isHighlighted = activeIndex === idx;
                        return (
                            <circle
                                key={seg.label}
                                cx="70"
                                cy="70"
                                r={radius}
                                fill="none"
                                stroke={seg.color}
                                strokeWidth={isHighlighted ? 20 : 16}
                                strokeDasharray={`${dash} ${circumference}`}
                                strokeDashoffset={offset}
                                className="cursor-pointer transition-all duration-200"
                                onMouseEnter={() => setActiveIndex(idx)}
                                onMouseLeave={() => setActiveIndex(null)}
                            />
                        );
                    })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-semibold tracking-tight tabular-nums">
                        {activeSegment ? activeSegment.value : total}
                    </span>
                    <span className="text-muted-foreground max-w-[84px] truncate text-[11px]">
                        {activeSegment ? activeSegment.label : centerLabel}
                    </span>
                </div>
            </div>

            <div className="grid w-full max-w-xs gap-2 text-xs">
                {segments.map((seg, idx) => {
                    const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
                    const isHighlighted = activeIndex === idx;
                    return (
                        <button
                            key={seg.label}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onMouseLeave={() => setActiveIndex(null)}
                            className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                                isHighlighted ? 'border-primary bg-muted font-medium' : 'border-border hover:bg-muted/50'
                            }`}
                        >
                            <span className="flex items-center gap-2">
                                <span className="size-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                                <span>{seg.label}</span>
                            </span>
                            <span className="tabular-nums">
                                <strong>{seg.value}</strong> <span className="text-muted-foreground">({pct}%)</span>
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
