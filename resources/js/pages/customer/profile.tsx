import { FlashBanner } from '@/components/flash-banner';
import InputError from '@/components/input-error';
import { StatusBadge } from '@/components/studio-ui';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useInitials } from '@/hooks/use-initials';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { Award, CalendarRange, FileCheck2, Star, Upload, UserCheck } from 'lucide-react';
import { useState } from 'react';

interface ActiveMembership {
    level_code: string | null;
    level_name: string | null;
    discount_rate: string | null;
    valid_from: string | null;
    valid_until: string | null;
}

interface CustomerProfileData {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    address: string | null;
    masked_identity_number: string | null;
    masked_sim_number: string | null;
    verification_status: string;
    account_status: string;
    active_membership: ActiveMembership | null;
}

interface DocumentItem {
    id: number;
    document_type: string;
    expires_at: string | null;
    verification_status: string;
    verified_by: string | null;
    verified_at: string | null;
    rejection_reason: string | null;
    mime_type: string | null;
    size_bytes: number | null;
    download_url: string;
}

interface MembershipHistoryItem {
    id: number;
    level_name: string;
    discount_rate: string | null;
    status: string;
    valid_from: string | null;
    valid_until: string | null;
    notes: string | null;
}

interface ReservationHistoryItem {
    id: number;
    booking_code: string;
    branch_name: string;
    return_branch_name: string | null;
    start_at: string | null;
    end_at: string | null;
    status: string;
    quoted_total: string | null;
    currency: string;
}

interface RentalHistoryItem {
    id: number;
    rental_code: string;
    vehicle_label: string;
    branch_name: string;
    status: string;
    picked_up_at: string | null;
    returned_at: string | null;
}

interface InvoiceHistoryItem {
    id: number;
    invoice_number: string;
    total_amount: string;
    currency: string;
    status: string;
    issued_at: string | null;
}

interface ReviewItem {
    id: number;
    rental_id: number | null;
    rating: number;
    review_text: string | null;
    status: string;
    created_at: string | null;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Beranda', href: '/dashboard' },
    { title: 'Profil Pelanggan', href: '/customer/profile' },
];

function documentLabel(type: string): string {
    if (type === 'identity_card') return 'KTP / Identitas Resmi';
    if (type === 'driver_license') return 'SIM Aktif';
    if (type === 'passport') return 'Paspor';
    return type;
}

export default function CustomerProfilePage({
    customer,
    documents,
    membershipHistory,
    reservations,
    rentals = [],
    invoices = [],
    reviews,
    documentTypes,
}: {
    customer: CustomerProfileData;
    documents: DocumentItem[];
    membershipHistory: MembershipHistoryItem[];
    reservations: ReservationHistoryItem[];
    rentals?: RentalHistoryItem[];
    invoices?: InvoiceHistoryItem[];
    rentalModuleReady?: boolean;
    paymentModuleReady?: boolean;
    reviews: ReviewItem[];
    documentTypes: string[];
}) {
    const getInitials = useInitials();
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const initialTabParam = urlParams?.get('tab');
    const returnTo = urlParams?.get('return_to');
    const [activeTab, setActiveTab] = useState<'profile' | 'documents' | 'history' | 'reviews'>(
        initialTabParam === 'documents' || initialTabParam === 'history' || initialTabParam === 'reviews'
            ? initialTabParam
            : 'profile',
    );
    const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
    const [fileSizeError, setFileSizeError] = useState<string | null>(null);

    const profileForm = useForm({
        name: customer.name ?? '',
        phone: customer.phone ?? '',
        address: customer.address ?? '',
        identity_number: '',
        sim_number: '',
    });

    const documentForm = useForm<{
        document_type: string;
        expires_at: string;
        file: File | null;
    }>({
        document_type: documentTypes[0] ?? 'identity_card',
        expires_at: '',
        file: null,
    });

    const reviewForm = useForm({
        rating: 5,
        review_text: '',
        rental_id: '',
    });

    const submitProfile = (e: React.FormEvent) => {
        e.preventDefault();
        profileForm.patch('/customer/profile', {
            preserveScroll: true,
            onSuccess: () => {
                profileForm.setData('identity_number', '');
                profileForm.setData('sim_number', '');
            },
        });
    };

    const handleDocumentFileChange = (file: File | null) => {
        if (filePreviewUrl) {
            URL.revokeObjectURL(filePreviewUrl);
            setFilePreviewUrl(null);
        }
        if (file && file.size > 5 * 1024 * 1024) {
            setFileSizeError('Ukuran file melebihi batas maksimal 5 MB. Pilih foto atau PDF yang lebih kecil.');
            documentForm.setData('file', null);
            return;
        }
        setFileSizeError(null);
        documentForm.setData('file', file);
        if (file && file.type.startsWith('image/')) {
            setFilePreviewUrl(URL.createObjectURL(file));
        }
    };

    const submitDocument = (e: React.FormEvent) => {
        e.preventDefault();
        if (fileSizeError) return;
        documentForm.post('/customer/documents', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                documentForm.reset('expires_at', 'file');
                if (filePreviewUrl) {
                    URL.revokeObjectURL(filePreviewUrl);
                    setFilePreviewUrl(null);
                }
            },
        });
    };

    const submitReview = (e: React.FormEvent) => {
        e.preventDefault();
        reviewForm.post('/customer/reviews', {
            preserveScroll: true,
            onSuccess: () => reviewForm.reset('review_text', 'rental_id'),
        });
    };

    const hasKtp = documents.some((d) => d.document_type === 'identity_card' && d.verification_status !== 'rejected');
    const hasSim = documents.some((d) => d.document_type === 'driver_license' && d.verification_status !== 'rejected');

    const tabs = [
        { id: 'profile' as const, label: 'Data Pribadi', icon: UserCheck },
        { id: 'documents' as const, label: `Verifikasi KTP & SIM (${documents.length})`, icon: FileCheck2 },
        { id: 'history' as const, label: `Riwayat & Tagihan (${reservations.length + invoices.length})`, icon: CalendarRange },
        { id: 'reviews' as const, label: `Ulasan Saya (${reviews.length})`, icon: Star },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Profil & Akun Pelanggan" />
            <div className="animate-fade-up mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 md:py-8 lg:px-8">
                <FlashBanner />

                {returnTo && returnTo.startsWith('/') && (
                    <div className="border-primary/30 bg-primary/5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs">
                        <span>Selesai mengunggah dokumen? Anda dapat langsung kembali melanjutkan pemesanan mobil.</span>
                        <Button asChild size="sm" className="rounded-xl">
                            <Link href={returnTo}>Kembali Lanjutkan Pesanan</Link>
                        </Button>
                    </div>
                )}

                <section className="bg-card border-border rounded-3xl border p-6 shadow-xs sm:p-8">
                    <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                        <div className="flex items-center gap-4">
                            <Avatar className="border-border size-16 border shadow-xs">
                                <AvatarFallback className="bg-primary text-primary-foreground text-lg font-semibold">
                                    {getInitials(customer.name)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{customer.name}</h1>
                                    <StatusBadge status={customer.verification_status} />
                                    {customer.account_status !== 'active' && <StatusBadge status={customer.account_status} />}
                                </div>
                                <p className="text-muted-foreground text-sm">
                                    {customer.email} {customer.phone ? `• ${customer.phone}` : ''}
                                </p>
                            </div>
                        </div>

                        <div className="bg-muted/40 border-border flex items-center gap-3 rounded-2xl border px-4 py-3">
                            <div className="bg-card flex size-10 items-center justify-center rounded-xl border">
                                <Award className="text-primary size-5" />
                            </div>
                            <div>
                                <div className="text-muted-foreground text-xs">Keanggotaan Aktif</div>
                                <div className="text-sm font-semibold">
                                    {customer.active_membership?.level_name ?? 'Reguler'}{' '}
                                    <span className="text-muted-foreground font-normal">
                                        ({customer.active_membership?.discount_rate ?? '0.00'}% diskon)
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <div className="flex flex-wrap gap-2">
                    {tabs.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition-all ${
                                activeTab === t.id
                                    ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                                    : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                            }`}
                        >
                            <t.icon className="size-3.5" />
                            <span>{t.label}</span>
                        </button>
                    ))}
                </div>

                {activeTab === 'profile' && (
                    <Card className="metric-card-surface max-w-2xl rounded-2xl">
                        <CardHeader className="border-b pb-4">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <UserCheck className="h-4 w-4" /> Data Profil &amp; Identitas
                            </CardTitle>
                            <CardDescription>
                                Nomor KTP dan SIM disimpan secara terenkripsi. Kosongkan jika tidak ingin mengubah data yang sudah tersimpan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="pt-6">
                            <form onSubmit={submitProfile} className="space-y-6">
                                <div className="space-y-4">
                                    <div className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                                        Informasi Dasar
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="name">Nama Lengkap</Label>
                                        <Input
                                            id="name"
                                            className="h-10"
                                            value={profileForm.data.name}
                                            onChange={(e) => profileForm.setData('name', e.target.value)}
                                            required
                                        />
                                        <InputError message={profileForm.errors.name} />
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="email">Alamat Email</Label>
                                            <Input id="email" className="bg-muted/50 h-10" value={customer.email} disabled />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="phone">Nomor Telepon / WhatsApp</Label>
                                            <Input
                                                id="phone"
                                                className="h-10"
                                                value={profileForm.data.phone}
                                                onChange={(e) => profileForm.setData('phone', e.target.value)}
                                                placeholder="08xxxxxxxxxx"
                                            />
                                            <InputError message={profileForm.errors.phone} />
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="address">Alamat Domisili</Label>
                                        <Input
                                            id="address"
                                            className="h-10"
                                            value={profileForm.data.address}
                                            onChange={(e) => profileForm.setData('address', e.target.value)}
                                            placeholder="Masukkan alamat tempat tinggal saat ini"
                                        />
                                        <InputError message={profileForm.errors.address} />
                                    </div>
                                </div>

                                <div className="space-y-4 border-t pt-5">
                                    <div className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                                        Data Identitas (KTP &amp; SIM)
                                    </div>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="identity_number">
                                                Nomor KTP {customer.masked_identity_number ? `(${customer.masked_identity_number})` : ''}
                                            </Label>
                                            <Input
                                                id="identity_number"
                                                className="h-10"
                                                value={profileForm.data.identity_number}
                                                onChange={(e) => profileForm.setData('identity_number', e.target.value)}
                                                placeholder="16 digit NIK (opsional jika sudah diisi)"
                                            />
                                            <InputError message={profileForm.errors.identity_number} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="sim_number">
                                                Nomor SIM A {customer.masked_sim_number ? `(${customer.masked_sim_number})` : ''}
                                            </Label>
                                            <Input
                                                id="sim_number"
                                                className="h-10"
                                                value={profileForm.data.sim_number}
                                                onChange={(e) => profileForm.setData('sim_number', e.target.value)}
                                                placeholder="Nomor SIM aktif (opsional jika sudah diisi)"
                                            />
                                            <InputError message={profileForm.errors.sim_number} />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex justify-end border-t pt-4">
                                    <Button type="submit" size="lg" className="h-10 w-full rounded-xl sm:w-auto sm:px-6" disabled={profileForm.processing}>
                                        {profileForm.processing ? 'Menyimpan Perubahan...' : 'Simpan Perubahan Profil'}
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                )}

                {activeTab === 'documents' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card className="metric-card-surface rounded-2xl">
                            <CardHeader className="border-b pb-4">
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Upload className="h-4 w-4" /> Unggah Dokumen Verifikasi
                                </CardTitle>
                                <CardDescription>
                                    Format JPG, PNG, atau PDF (maks. 5 MB). Dokumen Anda disimpan aman dan hanya digunakan untuk verifikasi sewa.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="pt-5">
                                <div className="bg-muted/35 mb-5 space-y-2 rounded-xl border p-3.5 text-xs">
                                    <div className="font-semibold">Kelengkapan Dokumen Wajib</div>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        <div className="flex items-center justify-between rounded-lg border bg-card px-3 py-2">
                                            <span>1. KTP / Identitas</span>
                                            <StatusBadge status={hasKtp ? 'verified' : 'pending'} label={hasKtp ? 'Sudah Diunggah' : 'Belum'} />
                                        </div>
                                        <div className="flex items-center justify-between rounded-lg border bg-card px-3 py-2">
                                            <span>2. SIM A Aktif</span>
                                            <StatusBadge status={hasSim ? 'verified' : 'pending'} label={hasSim ? 'Sudah Diunggah' : 'Belum'} />
                                        </div>
                                    </div>
                                    <p className="text-muted-foreground text-[11px]">
                                        Dokumen terenkripsi aman dan ditinjau tim cabang dalam 15–60 menit pada jam operasional (07:00–21:00 WITA).
                                    </p>
                                </div>

                                <form onSubmit={submitDocument} className="space-y-4">
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="document_type">Jenis Dokumen</Label>
                                            <select
                                                id="document_type"
                                                className="border-input bg-background h-10 rounded-lg border px-3 text-sm"
                                                value={documentForm.data.document_type}
                                                onChange={(e) => documentForm.setData('document_type', e.target.value)}
                                            >
                                                {documentTypes.map((type) => (
                                                    <option key={type} value={type}>
                                                        {documentLabel(type)}
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={documentForm.errors.document_type} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="expires_at">Masa Berlaku (Opsional)</Label>
                                            <Input
                                                id="expires_at"
                                                className="h-10"
                                                type="date"
                                                value={documentForm.data.expires_at}
                                                onChange={(e) => documentForm.setData('expires_at', e.target.value)}
                                            />
                                            <InputError message={documentForm.errors.expires_at} />
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="file">Foto / File Dokumen</Label>
                                        <label
                                            htmlFor="file"
                                            className="hover:bg-muted/50 border-border flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-5 text-center transition-colors"
                                        >
                                            <Upload className="text-muted-foreground size-5" />
                                            {documentForm.data.file ? (
                                                <>
                                                    <span className="text-sm font-medium">{documentForm.data.file.name}</span>
                                                    <span className="text-muted-foreground text-xs">
                                                        {(documentForm.data.file.size / 1024).toFixed(0)} KB • Klik untuk mengganti file
                                                    </span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="text-sm font-medium">Klik untuk memilih file KTP / SIM</span>
                                                    <span className="text-muted-foreground text-xs">JPG, PNG, atau PDF hingga 5 MB</span>
                                                </>
                                            )}
                                            <input
                                                id="file"
                                                type="file"
                                                accept=".jpg,.jpeg,.png,.pdf"
                                                className="sr-only"
                                                onChange={(e) => handleDocumentFileChange(e.target.files?.[0] ?? null)}
                                                required
                                            />
                                        </label>
                                        {filePreviewUrl && (
                                            <div className="overflow-hidden rounded-xl border bg-muted/30 p-2">
                                                <img
                                                    src={filePreviewUrl}
                                                    alt="Pratinjau dokumen"
                                                    className="mx-auto max-h-40 rounded-lg object-contain"
                                                />
                                            </div>
                                        )}
                                        <InputError message={fileSizeError ?? documentForm.errors.file} />
                                    </div>

                                    <Button
                                        type="submit"
                                        size="lg"
                                        className="h-10 w-full rounded-xl"
                                        disabled={documentForm.processing || fileSizeError !== null}
                                    >
                                        {documentForm.processing ? 'Mengunggah Dokumen...' : 'Unggah Dokumen Verifikasi'}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>

                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <FileCheck2 className="h-4 w-4" /> Dokumen Tersimpan
                                </CardTitle>
                                <CardDescription>Status peninjauan dokumen identitas &amp; SIM Anda.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-2.5 text-sm">
                                {documents.length === 0 ? (
                                    <p className="text-muted-foreground py-6 text-center text-sm">Belum ada dokumen yang diunggah.</p>
                                ) : (
                                    documents.map((doc) => (
                                        <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3">
                                            <div>
                                                <div className="font-medium">{documentLabel(doc.document_type)}</div>
                                                <div className="text-muted-foreground text-xs">
                                                    {doc.expires_at ? `Berlaku s.d. ${doc.expires_at}` : 'Tanpa kedaluwarsa'}
                                                    {doc.rejection_reason ? ` • Alasan: ${doc.rejection_reason}` : ''}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <StatusBadge status={doc.verification_status} />
                                                <a
                                                    href={doc.download_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="text-primary text-xs font-medium underline"
                                                >
                                                    Lihat
                                                </a>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}

                {activeTab === 'history' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="text-base">Riwayat Pesanan &amp; Sewa</CardTitle>
                                <CardDescription>Catatan pemesanan dan penggunaan armada Anda.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm">
                                <div>
                                    <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Pesanan</h4>
                                    {reservations.length === 0 ? (
                                        <p className="text-muted-foreground text-xs">Belum ada pesanan tercatat.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {reservations.map((r) => (
                                                <Link
                                                    key={r.id}
                                                    href="/reservations"
                                                    className="hover:bg-muted/40 flex items-center justify-between rounded-xl border p-3 transition-colors"
                                                >
                                                    <div>
                                                        <div className="font-medium">{r.booking_code}</div>
                                                        <div className="text-muted-foreground text-xs">
                                                            {r.branch_name} • {r.start_at} → {r.end_at}
                                                        </div>
                                                    </div>
                                                    <StatusBadge status={r.status} />
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="border-t pt-3">
                                    <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Riwayat Sewa</h4>
                                    {rentals.length === 0 ? (
                                        <p className="text-muted-foreground text-xs">Belum ada transaksi sewa tercatat.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {rentals.map((rt) => (
                                                <div key={rt.id} className="flex items-center justify-between rounded-xl border p-3">
                                                    <div>
                                                        <div className="font-medium">{rt.rental_code}</div>
                                                        <div className="text-muted-foreground text-xs">
                                                            {rt.vehicle_label} • {rt.branch_name}
                                                        </div>
                                                    </div>
                                                    <StatusBadge status={rt.status} />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="text-base">Tagihan &amp; Keanggotaan</CardTitle>
                                <CardDescription>Riwayat tagihan pembayaran dan tingkat keanggotaan Anda.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm">
                                <div>
                                    <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Tagihan &amp; Pembayaran</h4>
                                    {invoices.length === 0 ? (
                                        <p className="text-muted-foreground text-xs">Belum ada tagihan tercatat.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {invoices.map((inv) => (
                                                <div key={inv.id} className="flex items-center justify-between gap-2 rounded-xl border p-3">
                                                    <div>
                                                        <div className="font-medium">{inv.invoice_number}</div>
                                                        <div className="text-muted-foreground text-xs tabular-nums">
                                                            Rp {Number(inv.total_amount).toLocaleString('id-ID')}
                                                            {inv.issued_at ? ` • ${inv.issued_at}` : ''}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <StatusBadge status={inv.status} />
                                                        <Link href={`/billing/invoices/${inv.id}`} className="text-primary text-xs font-medium underline">
                                                            Lihat Tagihan
                                                        </Link>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="border-t pt-3">
                                    <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Riwayat Keanggotaan</h4>
                                    {membershipHistory.length === 0 ? (
                                        <p className="text-muted-foreground text-xs">Belum ada riwayat keanggotaan.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {membershipHistory.map((m) => (
                                                <div key={m.id} className="flex items-center justify-between rounded-xl border p-3">
                                                    <div>
                                                        <span className="font-medium">{m.level_name}</span>{' '}
                                                        <span className="text-muted-foreground text-xs">({m.discount_rate ?? 0}%)</span>
                                                        <div className="text-muted-foreground text-xs">
                                                            {m.valid_from} {m.valid_until ? `s.d. ${m.valid_until}` : ''}
                                                        </div>
                                                    </div>
                                                    <StatusBadge status={m.status} />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}

                {activeTab === 'reviews' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card className="metric-card-surface rounded-2xl">
                            <CardHeader className="border-b pb-4">
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Star className="h-4 w-4" /> Tulis Ulasan Layanan
                                </CardTitle>
                                <CardDescription>Bagikan pengalaman perjalanan Anda bersama MOVARA.</CardDescription>
                            </CardHeader>
                            <CardContent className="pt-5">
                                <form onSubmit={submitReview} className="space-y-4">
                                    <div className="grid gap-2">
                                        <Label>Berikan Rating Anda</Label>
                                        <div className="flex items-center gap-1.5">
                                            {[1, 2, 3, 4, 5].map((val) => {
                                                const active = val <= reviewForm.data.rating;
                                                return (
                                                    <button
                                                        key={val}
                                                        type="button"
                                                        onClick={() => reviewForm.setData('rating', val)}
                                                        className={`flex size-10 items-center justify-center rounded-xl border transition-all ${
                                                            active
                                                                ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                                                                : 'border-border text-muted-foreground hover:bg-muted'
                                                        }`}
                                                        aria-label={`${val} Bintang`}
                                                    >
                                                        <Star className={`size-5 ${active ? 'fill-current' : ''}`} />
                                                    </button>
                                                );
                                            })}
                                            <span className="text-muted-foreground ml-2 text-xs font-medium">
                                                {reviewForm.data.rating} dari 5 Bintang
                                            </span>
                                        </div>
                                        <InputError message={reviewForm.errors.rating} />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="review_text">Ceritakan Pengalaman Anda</Label>
                                        <textarea
                                            id="review_text"
                                            rows={3}
                                            value={reviewForm.data.review_text}
                                            onChange={(e) => reviewForm.setData('review_text', e.target.value)}
                                            placeholder="Bagaimana kondisi mobil, kebersihan, dan pelayanan di cabang?"
                                            className="border-input bg-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-xl border px-3 py-2.5 text-sm outline-none focus-visible:ring-1"
                                        />
                                        <InputError message={reviewForm.errors.review_text} />
                                    </div>

                                    <Button type="submit" size="lg" className="h-10 w-full rounded-xl" disabled={reviewForm.processing}>
                                        {reviewForm.processing ? 'Mengirim Ulasan...' : 'Kirim Ulasan'}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>

                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="text-base">Ulasan Terkirim</CardTitle>
                                <CardDescription>Daftar rating dan ulasan yang pernah Anda kirimkan.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-2.5 text-sm">
                                {reviews.length === 0 ? (
                                    <p className="text-muted-foreground py-6 text-center text-sm">Belum ada ulasan yang dikirim.</p>
                                ) : (
                                    reviews.map((rv) => (
                                        <div key={rv.id} className="rounded-xl border p-3">
                                            <div className="flex items-center justify-between">
                                                <span className="font-semibold">{rv.rating} / 5 Bintang</span>
                                                <span className="text-muted-foreground text-xs">{rv.created_at}</span>
                                            </div>
                                            {rv.review_text && <p className="text-muted-foreground mt-1 text-xs">{rv.review_text}</p>}
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
