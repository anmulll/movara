import { FlashBanner } from '@/components/flash-banner';
import { PageHeader, PageShell, StatCard } from '@/components/studio-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatPermissionLabel, formatRoleLabel } from '@/lib/labels';
import { type BranchSummary, type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { Building2, Search, ShieldCheck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';

interface UserRow {
    id: number;
    name: string;
    email: string;
    status: string;
    role: string;
    branch_ids: number[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Hak Akses & Cabang', href: '/admin/rbac' },
];

export default function RbacIndex({
    users,
    roles,
    roleMatrix,
    openPermissions,
    branches,
}: {
    users: UserRow[];
    roles: string[];
    roleMatrix: Record<string, string[]>;
    openPermissions: string[];
    branches: BranchSummary[];
}) {
    const [userQuery, setUserQuery] = useState('');
    const [edits, setEdits] = useState<Record<number, { role: string; branch_ids: number[] }>>(() => {
        const init: Record<number, { role: string; branch_ids: number[] }> = {};
        users.forEach((u) => {
            init[u.id] = { role: u.role || roles[0], branch_ids: u.branch_ids };
        });
        return init;
    });

    const filteredUsers = useMemo(() => {
        const q = userQuery.trim().toLowerCase();
        return users.filter(
            (u) =>
                !q ||
                u.name.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.role.toLowerCase().includes(q) ||
                formatRoleLabel(u.role).toLowerCase().includes(q),
        );
    }, [users, userQuery]);

    const toggleBranch = (userId: number, branchId: number) => {
        const cur = edits[userId]?.branch_ids ?? [];
        const next = cur.includes(branchId) ? cur.filter((id) => id !== branchId) : [...cur, branchId];
        setEdits({ ...edits, [userId]: { ...edits[userId], branch_ids: next } });
    };

    const saveUser = (userId: number) => {
        router.post(`/admin/rbac/users/${userId}`, edits[userId], { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Hak Akses & Cabang" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Pengaturan Peran, Hak Akses & Cabang"
                    description="Khusus Admin Utama. Setiap perubahan hak akses tercatat pada riwayat aktivitas."
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Pengguna" value={users.length} icon={Users} />
                    <StatCard label="Total Peran" value={roles.length} icon={ShieldCheck} />
                    <StatCard label="Total Cabang" value={branches.length} icon={Building2} />
                </div>

                <Card>
                    <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <CardTitle className="text-base">Penugasan Peran &amp; Cabang Pengguna</CardTitle>
                        <div className="relative w-full sm:w-64">
                            <Search className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4" />
                            <Input
                                value={userQuery}
                                onChange={(e) => setUserQuery(e.target.value)}
                                placeholder="Cari nama, email, atau peran..."
                                className="h-9 pl-8 text-xs"
                            />
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {filteredUsers.map((u) => {
                            const state = edits[u.id] ?? { role: u.role, branch_ids: u.branch_ids };
                            return (
                                <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-sm">
                                    <div className="min-w-48">
                                        <div className="font-medium">{u.name}</div>
                                        <div className="text-muted-foreground text-xs">{u.email}</div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3">
                                        <Select
                                            value={state.role}
                                            onValueChange={(v) => setEdits({ ...edits, [u.id]: { ...state, role: v } })}
                                        >
                                            <SelectTrigger className="w-52 rounded-xl">
                                                <SelectValue placeholder="Pilih peran" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {roles.map((r) => (
                                                    <SelectItem key={r} value={r}>
                                                        {formatRoleLabel(r)}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>

                                        <div className="flex flex-wrap items-center gap-2">
                                            {branches.map((b) => (
                                                <label key={b.id} className="flex cursor-pointer items-center gap-1.5 text-xs">
                                                    <Checkbox
                                                        checked={state.branch_ids.includes(b.id)}
                                                        onCheckedChange={() => toggleBranch(u.id, b.id)}
                                                    />
                                                    {b.code}
                                                </label>
                                            ))}
                                        </div>

                                        <Button size="sm" onClick={() => saveUser(u.id)}>
                                            Simpan
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </CardContent>
                </Card>

                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardTitle className="text-base">Matriks Hak Akses Aktif</CardTitle>
                        {openPermissions.length > 0 && (
                            <CardDescription>
                                Hak akses belum ditugaskan ke peran mana pun:{' '}
                                {openPermissions.map((p) => formatPermissionLabel(p)).join(', ')}
                            </CardDescription>
                        )}
                    </CardHeader>
                    <CardContent className="grid gap-3 md:grid-cols-2">
                        {Object.entries(roleMatrix).map(([role, perms]) => (
                            <div key={role} className="metric-card-surface rounded-xl border p-3.5 text-xs">
                                <div className="mb-2 font-semibold">{formatRoleLabel(role)}</div>
                                <div className="flex flex-wrap gap-1.5">
                                    {perms.length === 0 ? (
                                        <span className="text-muted-foreground">Belum ada hak akses khusus yang diberikan</span>
                                    ) : (
                                        perms.map((p) => (
                                            <Badge key={p} variant="secondary" className="rounded-lg font-normal">
                                                {formatPermissionLabel(p)}
                                            </Badge>
                                        ))
                                    )}
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </PageShell>
        </AppLayout>
    );
}
