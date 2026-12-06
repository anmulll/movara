import { FlashBanner } from '@/components/flash-banner';
import { EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { formatDocumentType, formatStatusLabel } from '@/lib/labels';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { Award, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';

interface AdminDocItem {
    id: number;
    document_type: string;
    expires_at: string | null;
    verification_status: string;
    rejection_reason: string | null;
    download_url: string;
}

interface AdminCustomerItem {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    verification_status: string;
    account_status: string;
    membership_name: string | null;
    pending_documents_count: number;
    documents: AdminDocItem[];
}

interface MembershipLevelItem {
    id: number;
    code: string;
    name: string;
    discount_rate: string;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Kelola Pelanggan', href: '/admin/customers' },
];

function badgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    if (status === 'verified' || status === 'active') return 'default';
    if (status === 'rejected' || status === 'suspended' || status === 'blacklisted') return 'destructive';
    return 'secondary';
}

export default function AdminCustomersIndex({
    customers,
    membershipLevels,
    accountStatuses,
    canVerify,
    canManageMembership,
    canManageStatus,
}: {
    customers: AdminCustomerItem[];
    membershipLevels: MembershipLevelItem[];
    accountStatuses: string[];
    canVerify: boolean;
    canManageMembership: boolean;
    canManageStatus: boolean;
}) {
    const [search, setSearch] = useState('');
    const [statusTab, setStatusTab] = useState<'all' | 'pending' | 'verified'>('all');
    const [rejectReasons, setRejectReasons] = useState<Record<number, string>>({});
    const [selectedMembership, setSelectedMembership] = useState<Record<number, string>>({});
    const [selectedStatus, setSelectedStatus] = useState<Record<number, string>>({});

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return customers
            .filter((c) => {
                if (statusTab === 'pending') return c.verification_status === 'pending' || c.pending_documents_count > 0;
                if (statusTab === 'verified') return c.verification_status === 'verified';
                return true;
            })
            .filter(
                (c) =>
                    !q ||
                    c.name.toLowerCase().includes(q) ||
                    c.email.toLowerCase().includes(q) ||
                    c.verification_status.toLowerCase().includes(q),
            );
    }, [customers, search, statusTab]);

    const handleVerify = (docId: number, decision: 'verified' | 'rejected') => {
        router.post(
            `/admin/customer-documents/${docId}/verify`,
            {
                decision,
                rejection_reason: decision === 'rejected' ? rejectReasons[docId] ?? '' : null,
            },
            { preserveScroll: true },
        );
    };

    const handleAssignMembership = (customerId: number) => {
        const levelId = selectedMembership[customerId] ?? String(membershipLevels[0]?.id ?? '');
        if (!levelId) return;
        router.post(
            `/admin/customers/${customerId}/membership`,
            { membership_level_id: Number(levelId) },
            { preserveScroll: true },
        );
    };

    const handleUpdateStatus = (customerId: number, currentStatus: string) => {
        const status = selectedStatus[customerId] ?? currentStatus;
        router.post(
            `/admin/customers/${customerId}/status`,
            { account_status: status },
            { preserveScroll: true },
        );
    };

    const verifiedCount = useMemo(() => customers.filter((c) => c.verification_status === 'verified').length, [customers]);
    const pendingDocsTotal = useMemo(() => customers.reduce((sum, c) => sum + c.pending_documents_count, 0), [customers]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Kelola Pelanggan" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Manajemen Pelanggan & Verifikasi"
                    description="Tinjau dokumen identitas/SIM, tetapkan level membership, dan kelola status akun pelanggan."
                    actions={
                        <div className="w-full sm:w-72">
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari nama, email, atau status..."
                            />
                        </div>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Pelanggan" value={customers.length} icon={Users} />
                    <StatCard label="Terverifikasi" value={verifiedCount} icon={ShieldCheck} />
                    <StatCard label="Dokumen Menunggu Review" value={pendingDocsTotal} icon={Award} />
                </div>

                <div className="border-border inline-flex w-fit rounded-full border p-1 text-xs">
                    {[
                        { id: 'all', label: `Semua (${customers.length})` },
                        { id: 'pending', label: 'Perlu Verifikasi' },
                        { id: 'verified', label: `Terverifikasi (${verifiedCount})` },
                    ].map((opt) => (
                        <button
                            key={opt.id}
                            type="button"
                            onClick={() => setStatusTab(opt.id as 'all' | 'pending' | 'verified')}
                            className={`rounded-full px-3.5 py-1 transition-colors ${
                                statusTab === opt.id ? 'bg-primary text-primary-foreground font-medium' : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>

                {filtered.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={UserCheck}
                            title="Tidak Ada Pelanggan Cocok"
                            description="Coba ubah kata kunci pencarian nama, email, atau status."
                        />
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {filtered.map((customer) => (
                            <Card key={customer.id} className="interactive-card">
                                <CardHeader>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <CardTitle className="text-base">{customer.name}</CardTitle>
                                            <CardDescription>
                                                {customer.email} {customer.phone ? `• ${customer.phone}` : ''}
                                            </CardDescription>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <StatusBadge
                                                status={customer.verification_status}
                                                label={`Verifikasi: ${formatStatusLabel(customer.verification_status)}`}
                                            />
                                            <StatusBadge
                                                status={customer.account_status}
                                                label={`Akun: ${formatStatusLabel(customer.account_status)}`}
                                            />
                                            <Badge variant="outline">
                                                {customer.membership_name ?? 'Non-Member'}
                                            </Badge>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4 text-sm">
                                    <div>
                                        <h4 className="mb-2 font-medium">Dokumen Pelanggan</h4>
                                        {customer.documents.length === 0 ? (
                                            <p className="text-muted-foreground">Belum mengunggah dokumen.</p>
                                        ) : (
                                            <div className="space-y-2">
                                                {customer.documents.map((doc) => (
                                                    <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
                                                        <div>
                                                            <div className="font-medium">{formatDocumentType(doc.document_type)}</div>
                                                            <div className="text-xs text-muted-foreground">
                                                                {doc.expires_at ? `Berlaku s.d. ${doc.expires_at}` : 'Tanpa kedaluwarsa'}
                                                                {doc.rejection_reason ? ` • Alasan: ${doc.rejection_reason}` : ''}
                                                            </div>
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <StatusBadge status={doc.verification_status} />
                                                            <a
                                                                href={doc.download_url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="text-xs font-medium text-primary underline"
                                                            >
                                                                Buka File
                                                            </a>
                                                            {canVerify && (
                                                                <>
                                                                    <Input
                                                                        className="h-8 w-44 text-xs"
                                                                        placeholder="Alasan jika ditolak"
                                                                        value={rejectReasons[doc.id] ?? ''}
                                                                        onChange={(e) =>
                                                                            setRejectReasons((prev) => ({
                                                                                ...prev,
                                                                                [doc.id]: e.target.value,
                                                                            }))
                                                                        }
                                                                    />
                                                                    <Button size="sm" onClick={() => handleVerify(doc.id, 'verified')}>
                                                                        Verifikasi
                                                                    </Button>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="destructive"
                                                                        onClick={() => handleVerify(doc.id, 'rejected')}
                                                                    >
                                                                        Tolak
                                                                    </Button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {(canManageMembership || canManageStatus) && (
                                        <div className="grid gap-4 border-t pt-3 sm:grid-cols-2">
                                            {canManageMembership && membershipLevels.length > 0 && (
                                                <div className="flex flex-wrap items-end gap-2">
                                                    <div className="grid gap-1">
                                                        <Label className="text-xs">Tetapkan Membership</Label>
                                                        <select
                                                            className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                                                            value={selectedMembership[customer.id] ?? String(membershipLevels[0].id)}
                                                            onChange={(e) =>
                                                                setSelectedMembership((prev) => ({
                                                                    ...prev,
                                                                    [customer.id]: e.target.value,
                                                                }))
                                                            }
                                                        >
                                                            {membershipLevels.map((lvl) => (
                                                                <option key={lvl.id} value={lvl.id}>
                                                                    {lvl.name} ({lvl.discount_rate}%)
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <Button size="sm" variant="secondary" onClick={() => handleAssignMembership(customer.id)}>
                                                        Simpan Membership
                                                    </Button>
                                                </div>
                                            )}

                                            {canManageStatus && (
                                                <div className="flex flex-wrap items-end gap-2">
                                                    <div className="grid gap-1">
                                                        <Label className="text-xs">Status Akun</Label>
                                                        <select
                                                            className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
                                                            value={selectedStatus[customer.id] ?? customer.account_status}
                                                            onChange={(e) =>
                                                                setSelectedStatus((prev) => ({
                                                                    ...prev,
                                                                    [customer.id]: e.target.value,
                                                                }))
                                                            }
                                                        >
                                                            {accountStatuses.map((st) => (
                                                                <option key={st} value={st}>
                                                                    {st}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => handleUpdateStatus(customer.id, customer.account_status)}
                                                    >
                                                        Update Status
                                                    </Button>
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
