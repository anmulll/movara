import { EmptyState, PageHeader, PageShell } from '@/components/studio-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatActionLabel, formatFieldKey, formatFieldValue, formatModuleLabel } from '@/lib/labels';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { ClipboardList, Download } from 'lucide-react';
import { useState } from 'react';

interface AuditItem {
    id: number;
    user_name: string;
    action: string;
    module: string | null;
    record_id: number | null;
    old_values: Record<string, unknown> | null;
    new_values: Record<string, unknown> | null;
    ip_address: string | null;
    created_at: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Catatan Aktivitas', href: '/audit-logs' },
];

export default function AuditIndex({
    logs,
    modules,
    filters,
}: {
    logs: AuditItem[];
    modules: string[];
    filters: { module: string; action: string };
}) {
    const [module, setModule] = useState(filters.module || 'all');
    const [action, setAction] = useState(filters.action || '');

    const applyFilter = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/audit-logs',
            { module: module === 'all' ? '' : module, action },
            { preserveState: true, replace: true }
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Catatan Aktivitas" />
            <PageShell>
                <PageHeader
                    title="Catatan Aktivitas & Keamanan"
                    description="Riwayat tindakan penting di seluruh bagian. Data rahasia otomatis disembunyikan demi keamanan."
                />

                <form onSubmit={applyFilter} className="bg-card flex flex-wrap gap-2 rounded-2xl border p-3.5">
                    <Select value={module} onValueChange={setModule}>
                        <SelectTrigger className="h-10 w-52 rounded-xl">
                            <SelectValue placeholder="Semua bagian" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua Bagian</SelectItem>
                            {modules.map((m) => (
                                <SelectItem key={m} value={m}>
                                    {formatModuleLabel(m)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Input
                        className="h-10 w-60 rounded-xl"
                        placeholder="Cari aktivitas (mis. pemesanan)..."
                        value={action}
                        onChange={(e) => setAction(e.target.value)}
                    />
                    <Button type="submit" variant="outline" className="h-10 rounded-xl">
                        Filter
                    </Button>
                    <Button type="button" variant="outline" className="h-10 rounded-xl" asChild>
                        <a
                            href={`/audit-logs/export?${new URLSearchParams({
                                ...(module !== 'all' ? { module } : {}),
                                ...(action ? { action } : {}),
                            }).toString()}`}
                        >
                            <Download className="size-4" />
                            Ekspor CSV
                        </a>
                    </Button>
                </form>

                {logs.length === 0 ? (
                    <Card className="rounded-2xl">
                        <EmptyState
                            icon={ClipboardList}
                            title="Belum ada catatan aktivitas"
                            description="Tidak ada aktivitas yang cocok dengan filter saat ini."
                        />
                    </Card>
                ) : (
                    <div className="space-y-2.5">
                        {logs.map((l) => (
                            <Card key={l.id} className="interactive-card rounded-2xl">
                                <CardContent className="space-y-2 pt-4 text-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline">{formatModuleLabel(l.module)}</Badge>
                                            <span className="font-semibold">{formatActionLabel(l.action)}</span>
                                            {l.record_id && <span className="text-muted-foreground">#{l.record_id}</span>}
                                        </div>
                                        <span className="text-muted-foreground">
                                            {l.user_name} • {l.ip_address ?? '-'} • {l.created_at}
                                        </span>
                                    </div>
                                    {(l.old_values || l.new_values) && (
                                        <div className="grid gap-2 pt-1 sm:grid-cols-2">
                                            {l.old_values && (
                                                <div className="bg-muted/60 space-y-1 rounded-xl p-2.5">
                                                    <div className="text-muted-foreground font-medium">Data Sebelumnya</div>
                                                    {Object.entries(l.old_values).map(([k, v]) => (
                                                        <div key={k} className="flex justify-between gap-2">
                                                            <span className="text-muted-foreground">{formatFieldKey(k)}</span>
                                                            <span className="text-right font-medium">{formatFieldValue(v)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            {l.new_values && (
                                                <div className="bg-muted/60 space-y-1 rounded-xl p-2.5">
                                                    <div className="text-muted-foreground font-medium">Data Terbaru</div>
                                                    {Object.entries(l.new_values).map(([k, v]) => (
                                                        <div key={k} className="flex justify-between gap-2">
                                                            <span className="text-muted-foreground">{formatFieldKey(k)}</span>
                                                            <span className="text-right font-medium">{formatFieldValue(v)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </PageShell>
        </AppLayout>
    );
}
