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
    const [activeTab, setActiveTab] = useState<'profile' | 'documents' | 'history' | 'reviews'>('profile');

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

    const submitDocument = (e: React.FormEvent) => {
        e.preventDefault();
        documentForm.post('/customer/documents', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => documentForm.reset('expires_at', 'file'),
        });
    };

    const submitReview = (e: React.FormEvent) => {
        e.preventDefault();
        reviewForm.post('/customer/reviews', {
            preserveScroll: true,
            onSuccess: () => reviewForm.reset('review_text', 'rental_id'),
        });
    };

    const tabs = [
        { id: 'profile' as const, label: 'Data Pribadi', icon: UserCheck },
        { id: 'documents' as const, label: `Dokumen KYC (${documents.length})`, icon: FileCheck2 },
        { id: 'history' as const, label: `Riwayat & Tagihan (${reservations.length + invoices.length})`, icon: CalendarRange },
        { id: 'reviews' as const, label: `Ulasan Saya (${reviews.length})`, icon: Star },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Profil & Akun Pelanggan" />
            <div className="animate-fade-up flex flex-col gap-6 px-4 py-6 sm:px-6 md:py-8">
                <FlashBanner />

                <section className="hero-mesh border-border rounded-3xl border p-6 sm:p-8">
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
                                    <StatusBadge status={customer.verification_status} label={`KYC: ${customer.verification_status}`} />
                                    <StatusBadge status={customer.account_status} label={`Akun: ${customer.account_status}`} />
                                </div>
                                <p className="text-muted-foreground text-sm">
                                    {customer.email} {customer.phone ? `• ${customer.phone}` : ''}
                                </p>
                            </div>
                        </div>

                        <div className="bg-card/90 border-border flex items-center gap-3 rounded-2xl border px-4 py-3 shadow-xs backdrop-blur-sm">
                            <div className="bg-muted flex size-10 items-center justify-center rounded-xl border">
                                <Award className="size-5 text-primary" />
                            </div>
                            <div>
                                <div className="text-xs text-muted-foreground">Membership Aktif</div>
                                <div className="font-semibold text-sm">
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
                    <Card className="max-w-2xl rounded-2xl">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <UserCheck className="h-4 w-4" /> Data Profil &amp; Identitas
                            </CardTitle>
                            <CardDescription>
                                Nomor KTP dan SIM disimpan terenkripsi. Kosongkan jika tidak ingin mengganti nilai tersimpan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={submitProfile} className="space-y-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="name">Nama Lengkap</Label>
                                    <Input
                                        id="name"
                                        value={profileForm.data.name}
                                        onChange={(e) => profileForm.setData('name', e.target.value)}
                                        required
                                    />
                                    <InputError message={profileForm.errors.name} />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="email">Email</Label>
                                        <Input id="email" value={customer.email} disabled />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="phone">Nomor Telepon</Label>
                                        <Input
                                            id="phone"
                                            value={profileForm.data.phone}
                                            onChange={(e) => profileForm.setData('phone', e.target.value)}
                                            placeholder="08xxxxxxxxxx"
                                        />
                                        <InputError message={profileForm.errors.phone} />
                                    </div>
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="address">Alamat Lengkap</Label>
                                    <Input
                                        id="address"
                                        value={profileForm.data.address}
                                        onChange={(e) => profileForm.setData('address', e.target.value)}
                                        placeholder="Alamat domisili saat ini"
                                    />
                                    <InputError message={profileForm.errors.address} />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-2">
                                        <Label htmlFor="identity_number">
                                            Nomor KTP / Identitas {customer.masked_identity_number ? `(${customer.masked_identity_number})` : ''}
                                        </Label>
                                        <Input
                                            id="identity_number"
                                            value={profileForm.data.identity_number}
                                            onChange={(e) => profileForm.setData('identity_number', e.target.value)}
                                            placeholder="Masukkan untuk simpan/ubah"
                                        />
                                        <InputError message={profileForm.errors.identity_number} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="sim_number">
                                            Nomor SIM {customer.masked_sim_number ? `(${customer.masked_sim_number})` : ''}
                                        </Label>
                                        <Input
                                            id="sim_number"
                                            value={profileForm.data.sim_number}
                                            onChange={(e) => profileForm.setData('sim_number', e.target.value)}
                                            placeholder="Masukkan untuk simpan/ubah"
                                        />
                                        <InputError message={profileForm.errors.sim_number} />
                                    </div>
                                </div>

                                <Button type="submit" disabled={profileForm.processing}>
                                    {profileForm.processing ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                )}

                {activeTab === 'documents' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Upload className="h-4 w-4" /> Unggah Dokumen Verifikasi
                                </CardTitle>
                                <CardDescription>
                                    Format JPG, PNG, atau PDF (maks. 5 MB). Disimpan pada storage privat.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={submitDocument} className="space-y-4">
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="document_type">Jenis Dokumen</Label>
                                            <select
                                                id="document_type"
                                                className="border-input bg-background h-9 rounded-md border px-3 text-sm"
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
                                                type="date"
                                                value={documentForm.data.expires_at}
                                                onChange={(e) => documentForm.setData('expires_at', e.target.value)}
                                            />
                                            <InputError message={documentForm.errors.expires_at} />
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="file">File Dokumen</Label>
                                        <Input
                                            id="file"
                                            type="file"
                                            accept=".jpg,.jpeg,.png,.pdf"
                                            onChange={(e) => documentForm.setData('file', e.target.files?.[0] ?? null)}
                                            required
                                        />
                                        <InputError message={documentForm.errors.file} />
                                    </div>

                                    <Button type="submit" disabled={documentForm.processing}>
                                        {documentForm.processing ? 'Mengunggah...' : 'Unggah Dokumen'}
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
                                <CardTitle className="text-base">Histori Reservasi &amp; Rental</CardTitle>
                                <CardDescription>Catatan pemesanan dan penggunaan armada Anda.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm">
                                <div>
                                    <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Reservasi</h4>
                                    {reservations.length === 0 ? (
                                        <p className="text-muted-foreground text-xs">Belum ada reservasi tercatat.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {reservations.map((r) => (
                                                <div key={r.id} className="flex items-center justify-between rounded-xl border p-3">
                                                    <div>
                                                        <div className="font-medium">{r.booking_code}</div>
                                                        <div className="text-muted-foreground text-xs">
                                                            {r.branch_name} • {r.start_at} → {r.end_at}
                                                        </div>
                                                    </div>
                                                    <StatusBadge status={r.status} />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="border-t pt-3">
                                    <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Rental</h4>
                                    {rentals.length === 0 ? (
                                        <p className="text-muted-foreground text-xs">Belum ada transaksi rental tercatat.</p>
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
                                <CardTitle className="text-base">Tagihan &amp; Membership</CardTitle>
                                <CardDescription>Riwayat invoice pembayaran dan level membership Anda.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm">
                                <div>
                                    <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Invoice &amp; Pembayaran</h4>
                                    {invoices.length === 0 ? (
                                        <p className="text-muted-foreground text-xs">Belum ada invoice tercatat.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {invoices.map((inv) => (
                                                <div key={inv.id} className="flex items-center justify-between gap-2 rounded-xl border p-3">
                                                    <div>
                                                        <div className="font-medium">{inv.invoice_number}</div>
                                                        <div className="text-muted-foreground text-xs tabular-nums">
                                                            {inv.currency} {Number(inv.total_amount).toLocaleString('id-ID')}
                                                            {inv.issued_at ? ` • ${inv.issued_at}` : ''}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <StatusBadge status={inv.status} />
                                                        <Link href={`/billing/invoices/${inv.id}`} className="text-primary text-xs font-medium underline">
                                                            Lihat Invoice
                                                        </Link>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="border-t pt-3">
                                    <h4 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Histori Membership</h4>
                                    {membershipHistory.length === 0 ? (
                                        <p className="text-muted-foreground text-xs">Belum ada histori membership.</p>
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
                        <Card className="rounded-2xl">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Star className="h-4 w-4" /> Tulis Ulasan Layanan
                                </CardTitle>
                                <CardDescription>Bagikan pengalaman perjalanan Anda bersama MOVARA.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={submitReview} className="space-y-3">
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div className="grid gap-2">
                                            <Label htmlFor="rating">Rating (1–5)</Label>
                                            <select
                                                id="rating"
                                                className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                                                value={reviewForm.data.rating}
                                                onChange={(e) => reviewForm.setData('rating', Number(e.target.value))}
                                            >
                                                {[5, 4, 3, 2, 1].map((val) => (
                                                    <option key={val} value={val}>
                                                        {val} Bintang
                                                    </option>
                                                ))}
                                            </select>
                                            <InputError message={reviewForm.errors.rating} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="rental_id">ID Rental (Opsional)</Label>
                                            <Input
                                                id="rental_id"
                                                type="number"
                                                value={reviewForm.data.rental_id}
                                                onChange={(e) => reviewForm.setData('rental_id', e.target.value)}
                                                placeholder="Contoh: 12"
                                            />
                                            <InputError message={reviewForm.errors.rental_id} />
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="review_text">Ulasan</Label>
                                        <Input
                                            id="review_text"
                                            value={reviewForm.data.review_text}
                                            onChange={(e) => reviewForm.setData('review_text', e.target.value)}
                                            placeholder="Tulis pengalaman Anda..."
                                        />
                                        <InputError message={reviewForm.errors.review_text} />
                                    </div>

                                    <Button type="submit" disabled={reviewForm.processing}>
                                        {reviewForm.processing ? 'Mengirim...' : 'Kirim Review'}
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
