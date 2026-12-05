import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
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
    { title: 'Audit Log', href: '/audit-logs' },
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
            <Head title="Audit Log" />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <div>
                    <h1 className="text-xl font-semibold">Audit &amp; Security Log</h1>
                    <p className="text-muted-foreground text-sm">
                        Catatan aktivitas kritis sistem. Field sensitif otomatis disanitasi menjadi <code>[REDACTED]</code>.
                    </p>
                </div>

                <form onSubmit={applyFilter} className="flex flex-wrap gap-2">
                    <Select value={module} onValueChange={setModule}>
                        <SelectTrigger className="w-44">
                            <SelectValue placeholder="Semua modul" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua Modul</SelectItem>
                            {modules.map((m) => (
                                <SelectItem key={m} value={m}>
                                    {m}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Input
                        className="w-56"
                        placeholder="Cari action (mis. reservation)"
                        value={action}
                        onChange={(e) => setAction(e.target.value)}
                    />
                    <Button type="submit" variant="outline">
                        Filter
                    </Button>
                </form>

                {logs.length === 0 ? (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Belum ada audit log</CardTitle>
                            <CardDescription>Tidak ada aktivitas yang cocok dengan filter saat ini.</CardDescription>
                        </CardHeader>
                    </Card>
                ) : (
                    <div className="space-y-2">
                        {logs.map((l) => (
                            <Card key={l.id}>
                                <CardContent className="space-y-1 pt-4 text-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline">{l.module ?? '-'}</Badge>
                                            <span className="font-semibold">{l.action}</span>
                                            {l.record_id && <span className="text-muted-foreground">#{l.record_id}</span>}
                                        </div>
                                        <span className="text-muted-foreground">
                                            {l.user_name} • {l.ip_address ?? '-'} • {l.created_at}
                                        </span>
                                    </div>
                                    {(l.old_values || l.new_values) && (
                                        <div className="grid gap-2 pt-1 sm:grid-cols-2">
                                            {l.old_values && (
                                                <pre className="bg-muted overflow-x-auto rounded p-2">
                                                    old: {JSON.stringify(l.old_values)}
                                                </pre>
                                            )}
                                            {l.new_values && (
                                                <pre className="bg-muted overflow-x-auto rounded p-2">
                                                    new: {JSON.stringify(l.new_values)}
                                                </pre>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
