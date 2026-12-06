import { PageHeader, PageShell, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';

interface TimelineDate {
    ymd: string;
    day: string;
    weekday: string;
    is_today: boolean;
}

interface TimelineCell {
    type: 'free' | 'confirmed' | 'pending' | 'maintenance';
    label: string;
    detail: string;
}

interface TimelineRow {
    id: number;
    label: string;
    plate_number: string;
    branch_name: string;
    status: string;
    cells: Record<string, TimelineCell>;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Armada', href: '/fleet/vehicles' },
    { title: 'Kalender Jadwal Armada', href: '/fleet/timeline' },
];

export default function FleetTimelinePage({
    startDate,
    prevStart,
    nextStart,
    dates,
    rows,
}: {
    startDate: string;
    prevStart: string;
    nextStart: string;
    dates: TimelineDate[];
    rows: TimelineRow[];
}) {
    const goTo = (start: string) => {
        router.get('/fleet/timeline', { start }, { preserveState: true, replace: true });
    };

    const cellStyle = (type: TimelineCell['type']) => {
        if (type === 'confirmed') return 'bg-primary text-primary-foreground font-semibold';
        if (type === 'pending') return 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-500/30 font-medium';
        if (type === 'maintenance') return 'bg-rose-500/20 text-rose-800 dark:text-rose-300 border-rose-500/30 font-medium';
        return 'bg-emerald-500/5 text-muted-foreground/40';
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Kalender Jadwal Armada" />
            <PageShell>
                <PageHeader
                    title="Kalender Jadwal Armada"
                    description={`Tampilan lini masa 14 hari mulai ${startDate} untuk memantau jadwal sewa dan perawatan seluruh unit cabang.`}
                    actions={
                        <div className="flex items-center gap-2">
                            <Button size="sm" variant="outline" className="rounded-xl" onClick={() => goTo(prevStart)}>
                                <ChevronLeft className="size-4" />
                                14 Hari Sebelumnya
                            </Button>
                            <Button
                                size="sm"
                                variant="outline"
                                className="rounded-xl"
                                onClick={() => router.get('/fleet/timeline')}
                            >
                                <CalendarDays className="size-4" />
                                Hari Ini
                            </Button>
                            <Button size="sm" variant="outline" className="rounded-xl" onClick={() => goTo(nextStart)}>
                                14 Hari Berikutnya
                                <ChevronRight className="size-4" />
                            </Button>
                        </div>
                    }
                />

                <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                        <span className="bg-primary size-3 rounded-sm" />
                        Terkonfirmasi / Disewa
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="size-3 rounded-sm border border-amber-500/40 bg-amber-500/25" />
                        Menunggu Pembayaran
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="size-3 rounded-sm border border-rose-500/40 bg-rose-500/25" />
                        Dalam Perawatan / Servis
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="size-3 rounded-sm border bg-emerald-500/10" />
                        Tersedia
                    </span>
                </div>

                <Card className="overflow-hidden rounded-2xl">
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[920px] border-collapse text-xs">
                                <thead>
                                    <tr className="bg-muted/45 border-b text-left">
                                        <th className="sticky left-0 z-10 min-w-52 bg-muted/80 px-4 py-3 font-semibold backdrop-blur-xs">
                                            Unit Armada
                                        </th>
                                        {dates.map((d) => (
                                            <th
                                                key={d.ymd}
                                                className={`min-w-12 px-1.5 py-2.5 text-center ${
                                                    d.is_today ? 'bg-primary/10 text-primary font-bold' : 'text-muted-foreground font-medium'
                                                }`}
                                            >
                                                <div className="text-[10px] uppercase">{d.weekday}</div>
                                                <div className="tabular-nums">{d.day}</div>
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {rows.length === 0 ? (
                                        <tr>
                                            <td colSpan={dates.length + 1} className="text-muted-foreground px-4 py-10 text-center">
                                                Tidak ada unit armada pada cakupan cabang Anda.
                                            </td>
                                        </tr>
                                    ) : (
                                        rows.map((row) => (
                                            <tr key={row.id} className="hover:bg-muted/20">
                                                <td className="bg-background sticky left-0 z-10 border-r px-4 py-2.5">
                                                    <div className="font-semibold">{row.label}</div>
                                                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                                                        <span className="font-mono">{row.plate_number}</span>
                                                        <StatusBadge status={row.status} />
                                                    </div>
                                                </td>
                                                {dates.map((d) => {
                                                    const cell = row.cells[d.ymd] ?? { type: 'free', label: '', detail: 'Tersedia' };
                                                    return (
                                                        <td key={d.ymd} className="p-1 text-center">
                                                            <div
                                                                title={cell.detail}
                                                                className={`flex h-9 items-center justify-center rounded-lg border px-1 text-[10px] ${cellStyle(cell.type)}`}
                                                            >
                                                                {cell.type === 'free' ? '·' : cell.label.slice(-3)}
                                                            </div>
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            </PageShell>
        </AppLayout>
    );
}
