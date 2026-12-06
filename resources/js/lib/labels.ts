/**
 * Kamus & pemformat terpusat agar tidak ada kode sistem (snake_case, dot.case, UPPER_SNAKE_CASE)
 * yang tampil mentah di layar pengguna.
 */

const ROLE_LABELS: Record<string, string> = {
    customer: 'Pelanggan',
    admin_rental: 'Admin Rental',
    manager_cabang: 'Manajer Cabang',
    finance_staff: 'Staf Keuangan',
    teknisi: 'Teknisi',
    owner: 'Pemilik (Owner)',
    system_administrator: 'Administrator Sistem',
};

const MODULE_LABELS: Record<string, string> = {
    auth: 'Autentikasi',
    identity: 'Identitas',
    users: 'Pengguna',
    rbac: 'Hak Akses & Peran',
    branches: 'Cabang',
    customers: 'Pelanggan',
    customer: 'Pelanggan',
    fleet: 'Armada',
    vehicles: 'Kendaraan',
    vehicle_categories: 'Kategori Kendaraan',
    reservations: 'Pemesanan',
    reservation: 'Pemesanan',
    rentals: 'Penyewaan',
    rental: 'Penyewaan',
    billing: 'Pembayaran & Tagihan',
    payments: 'Pembayaran',
    invoices: 'Tagihan',
    refunds: 'Pengembalian Dana',
    pricing: 'Tarif Otomatis',
    risk: 'Keamanan & Risiko',
    maintenance: 'Perawatan & Bengkel',
    predictive_maintenance: 'Prediksi Servis',
    monitoring: 'Pemantauan GPS',
    telemetry: 'Pemantauan GPS',
    bi: 'Laporan Bisnis',
    dss: 'Rekomendasi Cabang',
    audit: 'Catatan Aktivitas',
    settings: 'Pengaturan',
};

const ACTION_VERBS: Record<string, string> = {
    created: 'Dibuat',
    create: 'Buat',
    updated: 'Diperbarui',
    update: 'Perbarui',
    deleted: 'Dihapus',
    delete: 'Hapus',
    viewed: 'Dilihat',
    view: 'Lihat',
    manage: 'Kelola',
    approve: 'Setujui',
    approved: 'Disetujui',
    reject: 'Tolak',
    rejected: 'Ditolak',
    cancel: 'Batalkan',
    cancelled: 'Dibatalkan',
    complete: 'Selesaikan',
    completed: 'Selesai',
    start: 'Mulai',
    started: 'Dimulai',
    verify: 'Verifikasi',
    verified: 'Terverifikasi',
    assign: 'Tugaskan',
    assigned: 'Ditugaskan',
    sync: 'Sinkronisasi',
    synced: 'Disinkronkan',
    reconcile: 'Cocokkan',
    reconciled: 'Dicocokkan',
    refund: 'Pengembalian Dana',
    refunded: 'Dikembalikan',
    pickup: 'Serah Terima',
    return: 'Pengembalian',
    returned: 'Dikembalikan',
    reschedule: 'Ubah Jadwal',
    rescheduled: 'Jadwal Diubah',
    review: 'Tinjau',
    reviewed: 'Ditinjau',
    simulate: 'Simulasi',
    simulated: 'Disimulasikan',
    generate: 'Buat',
    generated: 'Dibuat',
    export: 'Ekspor',
    login: 'Masuk',
    logout: 'Keluar',
    execute: 'Kerjakan',
    request: 'Ajukan',
    requested: 'Diajukan',
    upload: 'Unggah',
    uploaded: 'Diunggah',
    dismiss: 'Abaikan',
    dismissed: 'Diabaikan',
    schedule: 'Jadwalkan',
    scheduled: 'Terjadwal',
};

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
    identity_card: 'KTP (Kartu Tanda Penduduk)',
    ktp: 'KTP (Kartu Tanda Penduduk)',
    driver_license: 'SIM (Surat Izin Mengemudi)',
    sim: 'SIM (Surat Izin Mengemudi)',
    passport: 'Paspor',
    family_card: 'Kartu Keluarga',
    kk: 'Kartu Keluarga',
    npwp: 'NPWP',
    selfie: 'Swafoto Verifikasi',
};

const SCOPE_LABELS: Record<string, string> = {
    all: 'Semua Cabang',
    all_branches: 'Semua Cabang',
    global: 'Semua Cabang',
    branch: 'Per Cabang',
    branch_scoped: 'Cabang Anda',
    own_branch: 'Cabang Anda',
    single_branch: 'Cabang Terpilih',
};

const PRICING_CODE_LABELS: Record<string, string> = {
    base_rental: 'Tarif Sewa Dasar',
    base_price: 'Harga Dasar',
    base: 'Tarif Dasar',
    demand_multiplier: 'Faktor Permintaan',
    demand: 'Faktor Permintaan',
    season_multiplier: 'Faktor Musim',
    season: 'Faktor Musim',
    member_discount: 'Diskon Member',
    discount: 'Diskon',
    extra_charge: 'Biaya Tambahan',
    extra_amount: 'Biaya Tambahan',
    extra: 'Biaya Tambahan',
    late_fee: 'Denda Keterlambatan',
    damage_charge: 'Biaya Kerusakan',
    risk_adjustment: 'Penyesuaian Risiko',
    default: 'Aturan Standar',
};

const FIELD_KEY_LABELS: Record<string, string> = {
    demand_multiplier: 'Pengali Permintaan',
    season_multiplier: 'Pengali Musim',
    season_windows: 'Periode Musim',
    season_from: 'Mulai Musim',
    season_to: 'Selesai Musim',
    min_price: 'Harga Minimum',
    max_price: 'Harga Maksimum',
    status: 'Status',
    verification_status: 'Status Verifikasi',
    account_status: 'Status Akun',
    role: 'Peran',
    roles: 'Peran',
    branch_id: 'Cabang',
    branch_ids: 'Daftar Cabang',
    total_amount: 'Total Tagihan',
    daily_rate: 'Tarif Harian',
    odometer_km: 'Odometer (km)',
    start_at: 'Waktu Mulai',
    end_at: 'Waktu Selesai',
    rejection_reason: 'Alasan Penolakan',
    reason: 'Alasan',
    notes: 'Catatan',
    decision: 'Keputusan',
    is_active: 'Status Aktif',
    from: 'Mulai',
    to: 'Selesai',
    multiplier: 'Pengali',
};

export const STATUS_LABEL_MAP: Record<string, string> = {
    active: 'Aktif',
    inactive: 'Nonaktif',
    open: 'Terbuka',
    due: 'Jatuh Tempo',
    upcoming: 'Mendatang',
    paid: 'Lunas',
    unpaid: 'Belum Dibayar',
    pending: 'Menunggu',
    pending_payment: 'Menunggu Pembayaran',
    pending_review: 'Menunggu Tinjauan',
    pending_verification: 'Menunggu Verifikasi',
    verified: 'Terverifikasi',
    unverified: 'Belum Terverifikasi',
    approved: 'Disetujui',
    confirmed: 'Terkonfirmasi',
    completed: 'Selesai',
    processed: 'Diproses',
    in_progress: 'Sedang Berjalan',
    available: 'Tersedia',
    booked: 'Dipesan',
    rented: 'Sedang Disewa',
    active_rental: 'Sedang Disewa',
    returned: 'Dikembalikan',
    maintenance: 'Dalam Perawatan',
    scheduled: 'Terjadwal',
    overdue: 'Terlambat',
    cancelled: 'Dibatalkan',
    rejected: 'Ditolak',
    failed: 'Gagal',
    expired: 'Kedaluwarsa',
    passed: 'Lolos',
    dismissed: 'Diabaikan',
    low: 'Rendah',
    medium: 'Sedang',
    high: 'Tinggi',
    critical: 'Kritis',
    proceed: 'Lanjutkan',
    auto_approve: 'Setujui Otomatis',
    additional_verification: 'Verifikasi Tambahan',
    require_deposit: 'Wajib Deposit',
    transaction_hold: 'Ditahan Sementara',
    manual_review: 'Perlu Tinjauan Manual',
    block_booking: 'Blokir Pemesanan',
    minor: 'Ringan',
    moderate: 'Sedang',
    major: 'Berat',
    none: 'Tidak Ada',
    minor_damage: 'Kerusakan Ringan',
    major_damage: 'Kerusakan Berat',
    good: 'Baik',
    on_hold: 'Ditahan',
    requested: 'Diminta',
    reschedule_requested: 'Pengajuan Ubah Jadwal',
    suspended: 'Ditangguhkan',
    blacklisted: 'Diblokir',
    quarantined: 'Dikuarantina',
    lost: 'Hilang',
    refunded: 'Dikembalikan',
    partially_refunded: 'Sebagian Dikembalikan',
    draft: 'Draf',
    entered: 'Masuk Area',
    exited: 'Keluar Area',
    actual: 'Aktual',
    stale: 'Tertunda',
    offline: 'Luring',
    info: 'Info',
};

/**
 * Fallback generik: mengubah string sistem (snake_case / dot.case / kebab-case)
 * menjadi teks kapitalisasi yang rapi tanpa karakter underscore.
 */
export function humanizeSystemCode(value: string | null | undefined): string {
    if (!value) return '-';
    const cleaned = String(value).trim();
    if (!cleaned) return '-';

    return cleaned
        .replace(/[._-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .split(' ')
        .map((word) => {
            if (!word) return '';
            const lower = word.toLowerCase();
            if (lower === 'id' || lower === 'ktp' || lower === 'sim' || lower === 'gps' || lower === 'doku' || lower === 'npwp') {
                return lower.toUpperCase();
            }
            return lower.charAt(0).toUpperCase() + lower.slice(1);
        })
        .join(' ');
}

export function formatStatusLabel(status: string | null | undefined): string {
    if (!status) return '-';
    const key = String(status).trim().toLowerCase();
    return STATUS_LABEL_MAP[key] ?? humanizeSystemCode(status);
}

export function formatRoleLabel(role: string | null | undefined): string {
    if (!role) return '-';
    const key = String(role).trim().toLowerCase();
    return ROLE_LABELS[key] ?? humanizeSystemCode(role);
}

export function formatModuleLabel(module: string | null | undefined): string {
    if (!module) return 'Umum';
    const key = String(module).trim().toLowerCase();
    return MODULE_LABELS[key] ?? humanizeSystemCode(module);
}

export function formatActionLabel(action: string | null | undefined): string {
    if (!action) return '-';
    const raw = String(action).trim().toLowerCase();
    if (STATUS_LABEL_MAP[raw]) return STATUS_LABEL_MAP[raw];

    const parts = raw.split(/[._-]+/).filter(Boolean);
    if (parts.length === 0) return '-';

    return parts
        .map((part) => MODULE_LABELS[part] ?? ACTION_VERBS[part] ?? humanizeSystemCode(part))
        .join(' — ');
}

export function formatPermissionLabel(permission: string | null | undefined): string {
    if (!permission) return '-';
    const parts = String(permission).trim().toLowerCase().split(/[._-]+/).filter(Boolean);
    if (parts.length === 0) return '-';

    const [first, ...rest] = parts;
    const mod = MODULE_LABELS[first] ?? humanizeSystemCode(first);
    if (rest.length === 0) return mod;

    const restLabel = rest.map((p) => ACTION_VERBS[p] ?? MODULE_LABELS[p] ?? humanizeSystemCode(p)).join(' ');
    return `${mod}: ${restLabel}`;
}

export function formatDocumentType(docType: string | null | undefined): string {
    if (!docType) return '-';
    const key = String(docType).trim().toLowerCase();
    return DOCUMENT_TYPE_LABELS[key] ?? humanizeSystemCode(docType);
}

export function formatScopeLabel(scope: string | null | undefined): string {
    if (!scope) return 'Semua Cabang';
    const key = String(scope).trim().toLowerCase();
    return SCOPE_LABELS[key] ?? humanizeSystemCode(scope);
}

export function formatPricingCode(code: string | null | undefined): string {
    if (!code) return '-';
    const key = String(code).trim().toLowerCase();
    return PRICING_CODE_LABELS[key] ?? humanizeSystemCode(code);
}

export function formatFieldKey(key: string): string {
    const normalized = String(key).trim().toLowerCase();
    return FIELD_KEY_LABELS[normalized] ?? humanizeSystemCode(key);
}

export function formatFieldValue(value: unknown): string {
    if (value === null || value === undefined || value === '') return '-';
    if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
    if (typeof value === 'number') return value.toLocaleString('id-ID');
    if (typeof value === 'string') {
        const lower = value.trim().toLowerCase();
        if (STATUS_LABEL_MAP[lower]) return STATUS_LABEL_MAP[lower];
        if (ROLE_LABELS[lower]) return ROLE_LABELS[lower];
        if (DOCUMENT_TYPE_LABELS[lower]) return DOCUMENT_TYPE_LABELS[lower];
        if (/^[a-z]+(_[a-z0-9]+)+$/i.test(value.trim())) {
            return humanizeSystemCode(value);
        }
        return value;
    }
    if (Array.isArray(value)) {
        if (value.length === 0) return '-';
        return value
            .map((item) => {
                if (typeof item === 'object' && item !== null) {
                    const obj = item as Record<string, unknown>;
                    if ('from' in obj && 'to' in obj) {
                        const mult = obj.multiplier ? ` (×${obj.multiplier})` : '';
                        return `${obj.from} s/d ${obj.to}${mult}`;
                    }
                    return Object.entries(obj)
                        .map(([k, v]) => `${formatFieldKey(k)}: ${formatFieldValue(v)}`)
                        .join(', ');
                }
                return formatFieldValue(item);
            })
            .join('; ');
    }
    if (typeof value === 'object') {
        return Object.entries(value as Record<string, unknown>)
            .map(([k, v]) => `${formatFieldKey(k)}: ${formatFieldValue(v)}`)
            .join(', ');
    }
    return String(value);
}
