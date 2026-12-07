import { FlashBanner } from '@/components/flash-banner';
import InputError from '@/components/input-error';
import { DataTableShell, EmptyState, PageHeader, PageShell, StatCard, StatusBadge } from '@/components/studio-ui';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Car, FolderKanban, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface CategoryItem {
    id: number;
    code: string;
    name: string;
    description: string | null;
    base_daily_rate: string | number;
    is_active: boolean;
    vehicles_count: number;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Armada', href: '/fleet/vehicles' },
    { title: 'Kategori Armada', href: '/fleet/categories' },
];

export default function FleetCategoriesIndex({
    categories,
    can,
}: {
    categories: CategoryItem[];
    can: { manage: boolean };
}) {
    const [createOpen, setCreateOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<CategoryItem | null>(null);

    const createForm = useForm({
        code: '',
        name: '',
        description: '',
        base_daily_rate: '',
        is_active: true as boolean,
    });

    const editForm = useForm({
        code: '',
        name: '',
        description: '',
        base_daily_rate: '',
        is_active: true as boolean,
    });

    const openEdit = (cat: CategoryItem) => {
        setEditTarget(cat);
        editForm.setData({
            code: cat.code,
            name: cat.name,
            description: cat.description ?? '',
            base_daily_rate: String(cat.base_daily_rate),
            is_active: cat.is_active,
        });
    };

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/fleet/categories', {
            onSuccess: () => {
                setCreateOpen(false);
                createForm.reset();
            },
        });
    };

    const submitEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editTarget) return;
        editForm.put(`/fleet/categories/${editTarget.id}`, {
            onSuccess: () => setEditTarget(null),
        });
    };

    const handleDelete = (cat: CategoryItem) => {
        router.delete(`/fleet/categories/${cat.id}`, { preserveScroll: true });
    };

    const activeCount = categories.filter((c) => c.is_active).length;
    const totalVehicles = categories.reduce((sum, c) => sum + c.vehicles_count, 0);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Kategori Armada" />
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Kategori Armada"
                    description="Kelola jenis kendaraan beserta tarif harian dasar per kategori."
                    actions={
                        <>
                            <Button asChild size="sm" variant="outline">
                                <Link href="/fleet/vehicles">
                                    <Car className="size-4" />
                                    Daftar Kendaraan
                                </Link>
                            </Button>
                            {can.manage && (
                                <Button size="sm" onClick={() => setCreateOpen(true)}>
                                    <Plus className="size-4" />
                                    Tambah Kategori
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total Kategori" value={categories.length} icon={FolderKanban} />
                    <StatCard label="Kategori Aktif" value={activeCount} />
                    <StatCard label="Total Unit Terkait" value={totalVehicles} icon={Car} />
                </div>

                {categories.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={FolderKanban}
                            title="Belum ada kategori armada"
                            description="Tambahkan kategori (mis. CITY, MPV, SUV) untuk mengelompokkan kendaraan."
                        />
                    </Card>
                ) : (
                    <DataTableShell title="Daftar Kategori" description="Kategori yang masih dipakai kendaraan tidak dapat dihapus.">
                        <table className="w-full min-w-[680px] border-collapse text-sm">
                            <thead>
                                <tr className="bg-muted/45 border-b text-left text-xs font-medium text-muted-foreground">
                                    <th className="px-4 py-3">Kode</th>
                                    <th className="px-4 py-3">Nama Kategori</th>
                                    <th className="px-4 py-3">Tarif Dasar / Hari</th>
                                    <th className="px-4 py-3">Jumlah Unit</th>
                                    <th className="px-4 py-3">Status</th>
                                    {can.manage && <th className="px-4 py-3 text-right">Aksi</th>}
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {categories.map((cat) => (
                                    <tr key={cat.id} className="hover:bg-muted/40 transition-colors">
                                        <td className="px-4 py-3 font-mono text-xs font-semibold">{cat.code}</td>
                                        <td className="px-4 py-3">
                                            <div className="font-medium">{cat.name}</div>
                                            {cat.description && <div className="text-muted-foreground text-xs">{cat.description}</div>}
                                        </td>
                                        <td className="px-4 py-3 font-medium">
                                            IDR {Number(cat.base_daily_rate).toLocaleString('id-ID')}
                                        </td>
                                        <td className="px-4 py-3">{cat.vehicles_count} unit</td>
                                        <td className="px-4 py-3">
                                            <StatusBadge status={cat.is_active ? 'active' : 'inactive'} label={cat.is_active ? 'Aktif' : 'Non-aktif'} />
                                        </td>
                                        {can.manage && (
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Button size="sm" variant="outline" onClick={() => openEdit(cat)}>
                                                        <Pencil className="size-3.5" />
                                                        Edit
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="destructive"
                                                        disabled={cat.vehicles_count > 0}
                                                        onClick={() => handleDelete(cat)}
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </DataTableShell>
                )}

                <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Tambah Kategori Armada</DialogTitle>
                            <DialogDescription>Isi kode unik, nama, dan tarif dasar harian.</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={submitCreate} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="create_code">Kode</Label>
                                    <Input
                                        id="create_code"
                                        value={createForm.data.code}
                                        onChange={(e) => createForm.setData('code', e.target.value)}
                                        placeholder="SUV"
                                        required
                                    />
                                    <InputError message={createForm.errors.code} />
                                </div>
                                <div>
                                    <Label htmlFor="create_rate">Tarif Dasar / Hari (IDR)</Label>
                                    <Input
                                        id="create_rate"
                                        type="number"
                                        min={1}
                                        value={createForm.data.base_daily_rate}
                                        onChange={(e) => createForm.setData('base_daily_rate', e.target.value)}
                                        required
                                    />
                                    <InputError message={createForm.errors.base_daily_rate} />
                                </div>
                            </div>
                            <div>
                                <Label htmlFor="create_name">Nama Kategori</Label>
                                <Input
                                    id="create_name"
                                    value={createForm.data.name}
                                    onChange={(e) => createForm.setData('name', e.target.value)}
                                    required
                                />
                                <InputError message={createForm.errors.name} />
                            </div>
                            <div>
                                <Label htmlFor="create_desc">Deskripsi</Label>
                                <Input
                                    id="create_desc"
                                    value={createForm.data.description}
                                    onChange={(e) => createForm.setData('description', e.target.value)}
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={createForm.processing}>
                                    {createForm.processing ? 'Menyimpan...' : 'Simpan Kategori'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>

                <Dialog open={editTarget !== null} onOpenChange={(o) => !o && setEditTarget(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Edit Kategori {editTarget?.code}</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={submitEdit} className="space-y-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <Label htmlFor="edit_code">Kode</Label>
                                    <Input
                                        id="edit_code"
                                        value={editForm.data.code}
                                        onChange={(e) => editForm.setData('code', e.target.value)}
                                        required
                                    />
                                    <InputError message={editForm.errors.code} />
                                </div>
                                <div>
                                    <Label htmlFor="edit_rate">Tarif Dasar / Hari (IDR)</Label>
                                    <Input
                                        id="edit_rate"
                                        type="number"
                                        min={1}
                                        value={editForm.data.base_daily_rate}
                                        onChange={(e) => editForm.setData('base_daily_rate', e.target.value)}
                                        required
                                    />
                                    <InputError message={editForm.errors.base_daily_rate} />
                                </div>
                            </div>
                            <div>
                                <Label htmlFor="edit_name">Nama Kategori</Label>
                                <Input
                                    id="edit_name"
                                    value={editForm.data.name}
                                    onChange={(e) => editForm.setData('name', e.target.value)}
                                    required
                                />
                                <InputError message={editForm.errors.name} />
                            </div>
                            <div>
                                <Label htmlFor="edit_desc">Deskripsi</Label>
                                <Input
                                    id="edit_desc"
                                    value={editForm.data.description}
                                    onChange={(e) => editForm.setData('description', e.target.value)}
                                />
                            </div>
                            <DialogFooter>
                                <Button type="submit" disabled={editForm.processing}>
                                    {editForm.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </PageShell>
        </AppLayout>
    );
}
