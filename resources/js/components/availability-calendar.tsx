import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface BookedRange {
    start_date: string;
    end_date: string;
    status: string;
}

const DAY_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTH_NAMES = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

function toYmd(year: number, monthIndex: number, day: number): string {
    const m = String(monthIndex + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
}

export function AvailabilityCalendar({
    bookedRanges,
    selectedStartDate,
    selectedEndDate,
}: {
    bookedRanges: BookedRange[];
    selectedStartDate?: string;
    selectedEndDate?: string;
}) {
    const today = useMemo(() => new Date(), []);
    const todayYmd = useMemo(() => toYmd(today.getFullYear(), today.getMonth(), today.getDate()), [today]);

    const [viewDate, setViewDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();

    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const isBooked = (ymd: string) => bookedRanges.some((r) => ymd >= r.start_date && ymd <= r.end_date);

    const isSelected = (ymd: string) => {
        if (!selectedStartDate || !selectedEndDate) return false;
        const s = selectedStartDate.slice(0, 10);
        const e = selectedEndDate.slice(0, 10);
        return ymd >= s && ymd <= e;
    };

    const goPrev = () => setViewDate(new Date(year, month - 1, 1));
    const goNext = () => setViewDate(new Date(year, month + 1, 1));

    const cells: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">
                    {MONTH_NAMES[month]} {year}
                </div>
                <div className="flex items-center gap-1">
                    <Button type="button" size="icon" variant="outline" className="size-7 rounded-lg" onClick={goPrev} aria-label="Bulan sebelumnya">
                        <ChevronLeft className="size-3.5" />
                    </Button>
                    <Button type="button" size="icon" variant="outline" className="size-7 rounded-lg" onClick={goNext} aria-label="Bulan berikutnya">
                        <ChevronRight className="size-3.5" />
                    </Button>
                </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted-foreground">
                {DAY_HEADERS.map((h) => (
                    <div key={h} className="py-1">
                        {h}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
                {cells.map((day, idx) => {
                    if (day === null) return <div key={`e-${idx}`} />;
                    const ymd = toYmd(year, month, day);
                    const past = ymd < todayYmd;
                    const booked = isBooked(ymd);
                    const selected = !booked && isSelected(ymd);

                    let cellClass = 'border-border/60 bg-background text-foreground';
                    if (past) {
                        cellClass = 'border-transparent bg-muted/30 text-muted-foreground/50';
                    } else if (booked) {
                        cellClass = 'border-rose-500/30 bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold line-through';
                    } else if (selected) {
                        cellClass = 'border-primary bg-primary text-primary-foreground font-semibold';
                    } else {
                        cellClass = 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                    }

                    return (
                        <div
                            key={ymd}
                            title={booked ? 'Sudah dipesan' : past ? 'Tanggal lewat' : selected ? 'Rentang pilihan Anda' : 'Tersedia'}
                            className={`flex h-8 items-center justify-center rounded-lg border transition-colors ${cellClass}`}
                        >
                            {day}
                        </div>
                    );
                })}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-emerald-500/30 border border-emerald-500/50" />
                    Tersedia
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-rose-500/30 border border-rose-500/50" />
                    Sudah Dipesan
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-primary" />
                    Pilihan Anda
                </span>
            </div>
        </div>
    );
}
