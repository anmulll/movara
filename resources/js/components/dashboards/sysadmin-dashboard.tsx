import { DataTableShell, PageHeader, PageShell, StatCard } from '@/components/studio-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Link } from '@inertiajs/react';
import { Building2, ClipboardList, Search, ShieldCheck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface SysAdminDashboardData {
    kpis: {
        total_users: number;
        total_roles: number;
        active_branches: number;
        audit_count: number;
    };
    role_distribution: { role: string; count: number }[];
    recent_audits: {
        id: number;
        module: string;
        action: string;
        user_name: string;
        created_at: string | null;
    }[];
}

export function SysAdminDashboard({ userName, data }: { userName: string; data: SysAdminDashboardData }) {
    const [auditQuery, setAuditQuery] = useState('');
    const maxRoleCount = Math.max(1, ...data.role_distribution.map((r) => r.count));

    const filteredAudits = useMemo(() => {
        const q = auditQuery.trim().toLowerCase();
        return data.recent_audits.filter(
            (log) =>
                !q ||
                log.module.toLowerCase().includes(q) ||
                log.action.toLowerCase().includes(q) ||
                log.user_name.toLowerCase().includes(q),
        );
    }, [data.recent_audits, auditQuery]);

    return (
        <PageShell>
            <PageHeader
                title="System Governance & RBAC"
                description={`Halo ${userName} — kelola hak akses pengguna, penugasan cabang, dan pantau integritas aktivitas sistem.`}
                actions={
                    <Button asChild size="sm">
                        <Link href="/admin/rbac">
                            <ShieldCheck className="size-4" />
                            Kelola RBAC &amp; Cabang
                        </Link>
                    </Button>
                }
            />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Total Pengguna" value={data.kpis.total_users} icon={Users} />
                <StatCard label="Role Terdefinisi" value={data.kpis.total_roles} icon={ShieldCheck} />
                <StatCard label="Cabang Aktif" value={data.kpis.active_branches} icon={Building2} />
                <StatCard label="Entri Audit Log" value={data.kpis.audit_count} icon={ClipboardList} />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Distribusi Role</CardTitle>
                        <CardDescription>Proporsi akun aktif per peran RBAC.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {data.role_distribution.map((row) => (
                            <div key={row.role} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-medium">{row.role}</span>
                                    <span className="text-muted-foreground tabular-nums">{row.count} akun</span>
                                </div>
                                <div className="bg-muted h-2 w-full overflow-hidden rounded-full">
                                    <div
                                        className="h-full rounded-full transition-all duration-500"
                                        style={{
                                            width: `${Math.max(6, (row.count / maxRoleCount) * 100)}%`,
                                            backgroundColor: 'var(--chart-1)',
                                        }}
                                    />
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>

                <DataTableShell
                    className="lg:col-span-2"
                    title="Aktivitas Sistem Terbaru"
                    description="Log tindakan kritis terbaru lintas modul."
                    actions={
                        <div className="relative w-full sm:w-56">
                            <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4" />
                            <Input
                                value={auditQuery}
                                onChange={(e) => setAuditQuery(e.target.value)}
                                placeholder="Cari modul, aksi, user..."
                                className="h-9 pl-8 text-xs"
                            />
                        </div>
                    }
                >
                    <table className="w-full min-w-[520px] border-collapse text-sm">
                        <thead>
                            <tr className="bg-muted/45 border-b text-left text-xs font-medium text-muted-foreground">
                                <th className="px-4 py-3">Modul</th>
                                <th className="px-4 py-3">Aksi</th>
                                <th className="px-4 py-3">Pengguna</th>
                                <th className="px-4 py-3">Waktu</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {filteredAudits.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="text-muted-foreground px-4 py-6 text-center text-sm">
                                        Tidak ada catatan audit yang cocok.
                                    </td>
                                </tr>
                            ) : (
                                filteredAudits.map((log) => (
                                    <tr key={log.id} className="hover:bg-muted/40 transition-colors">
                                        <td className="px-4 py-2.5">
                                            <Badge variant="outline">{log.module}</Badge>
                                        </td>
                                        <td className="px-4 py-2.5 font-mono text-xs">{log.action}</td>
                                        <td className="px-4 py-2.5 text-xs">{log.user_name}</td>
                                        <td className="text-muted-foreground px-4 py-2.5 text-xs">{log.created_at ?? '-'}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </DataTableShell>
            </div>
        </PageShell>
    );
}
