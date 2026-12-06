# LAPORAN AKHIR PROYEK & DOKUMENTASI TEKNIS
## MOVARA — Vehicle Rental Management System

**Disusun oleh:** Audit Teknis Codebase (Principal Software Engineer & Technical Writer)  
**Repository:** `anmulll/movara` (Branch produksi: `main`, pengembangan: `develop`)  
**Cakupan Audit:** Seluruh codebase backend Laravel 12, frontend React 19 + TypeScript + Inertia.js, 51 migrasi database, 13 modul domain, dan infrastruktur deployment Railway.  
**Status Pengujian Otomatis:** `166 passed (1.123 assertions)` via `php artisan test`.

---

## BAB 1: Ringkasan Eksekutif & Gambaran Umum Sistem

### 1.1 Tujuan Proyek, Masalah yang Diselesaikan, dan Target Pengguna
**MOVARA** adalah aplikasi web **Vehicle Rental Management System (VRMS)** berbasis *Modular Monolith* yang mengintegrasikan portal pemesanan pelanggan (B2C) dan operasional rental multi-cabang (B2B/internal) dalam satu sistem terpadu.

Masalah operasional utama yang diselesaikan oleh codebase ini:
1. **Pencegahan Double Booking di Level Database:** Menggunakan penguncian baris (`SELECT ... FOR UPDATE`) melalui `App\Modules\Reservation\Services\VehicleLock::transaction()` agar dua pelanggan yang memesan mobil sama pada rentang tanggal bertabrakan tidak pernah keduanya lolos.
2. **Alur Transaksi End-to-End Tanpa Input Berulang:** Pelanggan memilih mobil di `/catalog/{vehicle}`, menerapkan kode promo secara langsung, memesan dalam 1 langkah, dan otomatis diarahkan ke halaman tagihan (`/billing/invoices/{invoice}`) untuk membayar via DOKU Checkout.
3. **Pengendalian Kelayakan Armada & Risiko:** Unit dengan *Work Order* bengkel terbuka otomatis diblokir dari penyewaan melalui `App\Modules\Reservation\Services\CompositeVehicleEligibility` yang memanggil `MaintenanceBlockService`, sementara transaksi berisiko tinggi ditahan otomatis oleh `RiskEvaluator`.
4. **Visibilitas Manajemen Multi-Cabang:** Setiap data operasional diisolasi berdasarkan cabang melalui trait `App\Shared\Support\Concerns\ScopedByBranch`, sementara Owner/Manager memperoleh ringkasan KPI aktual di `/bi`, rekomendasi strategis di `/dss`, dan pemantauan lokasi/geofence di `/monitoring`.

**Target Pengguna:** Pelanggan penyewa mobil (individu/korporat), staf operasional cabang (Admin Rental), staf keuangan (Finance Staff), teknisi bengkel (Teknisi), pimpinan cabang (Manager Cabang), pemilik bisnis (Owner), dan pengelola akses (System Administrator).

---

### 1.2 Daftar Lengkap Fitur yang Sudah Berjalan & Statusnya

| Kode | Fitur / Modul | Rute Utama | Status | Catatan Implementasi |
| :--- | :--- | :--- | :--- | :--- |
| **PR-001** | Manajemen Pelanggan, Dokumen KTP/SIM, Membership, Ulasan | `/customer/profile`, `/admin/customers` | **Berjalan** | Verifikasi dokumen, manajemen status akun, pemberian level membership, dan ulasan pasca-sewa. |
| **PR-002** | Manajemen Armada & Kategori + Kalender Jadwal (Gantt) | `/fleet/vehicles`, `/fleet/categories`, `/fleet/timeline` | **Berjalan** | CRUD unit & kategori, riwayat status, dan tampilan lini masa 14 hari (`FleetTimelineController`). |
| **PR-003** | Katalog Pelanggan, Kalender Ketersediaan, Bandingkan Mobil, Reservasi | `/catalog`, `/catalog/{vehicle}`, `/reservations` | **Berjalan** | Booking 1 langkah, kunci concurrency MySQL, pembatalan, pengajuan ubah jadwal, komparasi 3 unit, tombol WhatsApp cabang. |
| **PR-004** | Operasional Sewa (Pickup, Return, e-BAST, Kerusakan, Selesai) | `/rentals`, `/reservations/{id}/pickup`, `/rentals/{id}/return` | **Berjalan** | Inspeksi odometer/BBM/foto, kanvas tanda tangan digital e-BAST (`SignaturePad`), laporan kerusakan, dan denda. |
| **PR-005** | Tagihan, DOKU Checkout, Webhook, Rekonsiliasi, Refund, Cetak PDF, Ekspor CSV | `/billing/invoices`, `/webhooks/doku/notification` | **Berjalan\*** | Kode & verifikasi HMAC webhook selesai; memerlukan kredensial DOKU aktif di `.env` untuk checkout live. |
| **PR-006** | Perawatan & Bengkel (Jadwal Rutin, Work Order, Suku Cadang) | `/maintenance` | **Berjalan** | Evaluasi jadwal berbasis tanggal/km, sinkronisasi odometer, verifikasi kelayakan, blokir sewa otomatis. |
| **PR-007** | Tarif Otomatis (Dynamic Pricing) & Voucher Promo | `/pricing`, `/catalog/promo/validate` | **Berjalan** | Formula `multiplicative_v1` (D-22), snapshot harga per reservasi, dan sistem kode promo (`PromoVoucherService`). |
| **PR-008** | Pemantauan GPS & Geofence | `/monitoring`, `/api/monitoring/gps/ingest` | **Berjalan** | Peta MapLibre (lazy-loaded), manajemen perangkat, poligon geofence (`GeofenceGeometryService`), mode simulasi. |
| **PR-009** | Keamanan & Penilaian Risiko (Risk & Fraud) | `/risk` | **Berjalan** | Penilaian 5 faktor berbobot total 100% dari data nyata (`DatabaseRiskSignals`), simulasi, dan tinjauan manual. |
| **PR-010** | Prediksi Jadwal Servis (Predictive Maintenance) | `/predictive-maintenance` | **Berjalan** | Penilaian deterministik `rule_baseline_v1` (0–100) dengan faktor pemicu dan konversi 1 klik ke jadwal servis. |
| **PR-011** | Laporan Bisnis (BI) & Ekspor CSV | `/bi`, `/bi/export` | **Berjalan** | 5 KPI resmi (`DatabaseBiMetricsSource`), donut chart armada, pendapatan per cabang, ekspor CSV UTF-8 BOM. |
| **PR-012** | Rekomendasi Strategis (DSS) | `/dss` | **Berjalan** | 3 skenario analisis (*Penambahan Kendaraan*, *Peremajaan Unit*, *Performa Cabang*) dengan pengaman *Data Terbatas*. |
| **PR-013** | Notifikasi In-App & Pengingat Terjadwal | `/notifications`, `movara:send-reminders` | **Berjalan\*** | In-app + badge unread di header semua role aktif; kanal eksternal Email/WA masih memakai `UnconfiguredExternalChannelAdapter`. |
| **PR-014** | Role-Based Access Control (RBAC) & Cakupan Cabang | `/admin/rbac` | **Berjalan** | 7 peran berbasis Spatie Permission (`PermissionMatrix`) + pembatasan cabang per pengguna. |
| **PR-015** | Audit Log, Redaksi Data Rahasia & Ekspor CSV | `/audit-logs`, `/audit-logs/export` | **Berjalan** | Mencatat login/logout dan aksi penting dengan penyembunyian field sensitif otomatis (`AuditLogger`). |

---

### 1.3 Peran Pengguna (User Roles) & Hak Akses
Seluruh izin didefinisikan terpusat pada `app/Modules/Identity/Support/PermissionMatrix.php -> rolePermissions()` dan di-seed oleh `database/seeders/RolePermissionSeeder.php`:

| Peran (`RoleName`) | Cakupan Cabang | Tanggung Jawab & Izin Inti |
| :--- | :--- | :--- |
| **`customer`** (Pelanggan) | Data milik sendiri | Melihat katalog, memesan (`reservation.create`), melihat/membatalkan pesanan sendiri, mengelola profil & dokumen KTP/SIM, membayar tagihan, mengajukan refund sendiri, memberi ulasan. |
| **`admin_rental`** (Admin Rental) | Cabang yang ditugaskan | Operasional harian: membuat/mengubah/membatalkan reservasi, verifikasi dokumen & status pelanggan, mengelola armada & status, menjalankan Serah Terima (`rental.pickup`), Pengembalian (`rental.return`), Selesai (`rental.complete`), mengelola perawatan & GPS, serta meninjau risiko. |
| **`manager_cabang`** (Manajer Cabang) | Cabang yang ditugaskan | Semua kewenangan operasional cabang ditambah persetujuan ubah jadwal (`reservation.approve`), hapus armada (`fleet.delete`), manajemen kategori, persetujuan refund (`billing.refund.approve`), manajemen aturan tarif & risiko, akses penuh BI, DSS, dan Audit Log. |
| **`finance_staff`** (Staf Keuangan) | Cabang yang ditugaskan | Membuat & melihat tagihan (`billing.invoice.*`), rekonsiliasi pembayaran DOKU (`billing.payment.reconcile`), mengajukan & menyetujui pengembalian dana (`billing.refund.*`), melihat tarif dan BI finansial (`bi.view-financial`). |
| **`teknisi`** (Teknisi) | Cabang yang ditugaskan | Melihat & mengeksekusi tugas servis bengkel (`maintenance.execute`), mengelola suku cadang, dan memindahkan status unit masuk/keluar perawatan (`fleet.set-maintenance`). |
| **`owner`** (Pemilik) | Global (semua cabang) | Pengawasan eksekutif & strategis: akses baca seluruh operasional lintas cabang, manajemen aturan tarif & risiko (`pricing.manage-rules`, `risk.manage-rules`), akses penuh BI (`bi.view-full`), DSS (`dss.view`), dan Audit Log (`audit.view`). |
| **`system_administrator`** (Admin Sistem) | Global | Tata kelola akses & pengguna: `rbac.manage` (mengubah peran pengguna dan menugaskan cabang di `/admin/rbac`). |

---

## BAB 2: Tech Stack & Analisis Dependencies

Data di bawah diambil langsung dari manifest `composer.json`, `package.json`, `nixpacks.toml`, dan `railway.json`.

### 2.1 Backend Dependencies (`composer.json`)

| Paket / Teknologi | Versi | Fungsi Spesifik di Proyek MOVARA | Alasan Teknis Penggunaan |
| :--- | :--- | :--- | :--- |
| **PHP** | `^8.2` (Nixpacks: `php83`) | Runtime backend utama | Mendukung *typed properties*, `readonly`, *backed enums* (`ReservationStatus`, `VehicleStatus`, `InvoiceStatus`) yang dipakai luas di seluruh modul. |
| **Laravel Framework** | `^12.0` | Kerangka kerja MVC, ORM Eloquent, Queue, Scheduler, Validation, Policy | Menyediakan fondasi transaksi DB, middleware, event/listener, dan testing suite (`RefreshDatabase`) yang matang untuk Modular Monolith. |
| **Inertia.js Laravel** | `^2.0` | Jembatan server-driven SPA antara Laravel Controller dan halaman React | Menghilangkan kebutuhan membangun REST API terpisah & duplikasi state auth/CSRF; props dikirim langsung dari controller (`Inertia::render()`). |
| **Spatie Laravel Permission** | `^8.5` | Implementasi RBAC 7 peran & puluhan granular permissions (`PermissionMatrix`) | Terintegrasi dengan Laravel `Gate` & `$user->can(...)`, mendukung caching izin dan auditabilitas peran. |
| **Tightenco Ziggy** | `^2.4` | Eksposur helper route Laravel ke frontend bila dibutuhkan | Mempermudah sinkronisasi nama route backend di lingkungan Inertia. |
| **Predis** | `^3.8` | Klien Redis berbasis PHP murni (`config/database.php`) | Menghindari kegagalan `Class "Redis" not found` pada container Nixpacks yang tidak mengaktifkan ekstensi C `phpredis` secara otomatis. |
| **PHPUnit** | `^11.5` (dev) | Menjalankan 166 automated feature & unit tests (`php artisan test`) | Memastikan aturan bisnis kritis (concurrency booking, HMAC webhook DOKU, RBAC, lifecycle rental) tidak pernah regresi. |

### 2.2 Frontend Dependencies (`package.json`)

| Paket / Teknologi | Versi | Fungsi Spesifik di Proyek MOVARA | Alasan Teknis Penggunaan |
| :--- | :--- | :--- | :--- |
| **React & React DOM** | `^19.0.0` | Library UI deklaratif untuk seluruh halaman pelanggan & staff | Ekosistem komponen kaya, performa tinggi untuk tabel interaktif, modal, dan form multi-tahap. |
| **TypeScript** | `^5.7.2` | Pengetikan statis pada props Inertia, form, dan komponen UI | Mencegah bug tipe data (mis. properti opsional pada dashboard & payload tagihan) saat kompilasi. |
| **@inertiajs/react** | `^2.0.0` | `useForm`, `router`, `Link`, `Head`, `usePage` di seluruh halaman | Menangani navigasi SPA, upload multipart (`forceFormData`), validasi error form, dan shared props (`auth`, `flash`, `unreadNotificationsCount`). |
| **Tailwind CSS & @tailwindcss/vite** | `^4.0.0` / `^4.0.6` | Design system & styling utility-first (`resources/css/app.css`) | Mendukung CSS variables tema terang/gelap, 3 preset aksen, dan `@media print` untuk cetak invoice PDF. |
| **Radix UI Primitives** | `^1.x`–`^2.x` | Primitif aksesibel untuk `Dialog`, `Select`, `Sheet`, `DropdownMenu`, `Checkbox`, `Tooltip`, `Avatar` | Menjamin aksesibilitas keyboard/ARIA tanpa mengorbankan kustomisasi visual MOVARA. |
| **Framer Motion** | `^15.0.1` | Animasi transisi halaman (`PageShell`), `FadeInUp`, parallax hero, dan `layoutId` nav pill | Memberikan rasa aplikasi modern yang halus dengan kurva `MOVARA_EASE = [0.22, 1, 0.36, 1]` (`motion-primitives.tsx`). |
| **MapLibre GL** | `^6.21.0` | Render peta vektor interaktif, marker kendaraan, rute perjalanan, dan poligon geofence (`monitoring-map.tsx`) | Open-source tanpa biaya lisensi API Mapbox; di-*lazy-load* dan dipisah ke chunk `vendor-maplibre`. |
| **Lucide React** | `^0.475.0` | Ikon vektor konsisten di seluruh navigasi, KPI, dan tombol aksi | Ringan, *tree-shakeable*, dan seragam secara visual. |
| **Vite** | `^6.0` | Dev server HMR & production bundler (`vite.config.js`) | Build cepat (~6–8 detik) dengan dukungan `manualChunks` untuk optimasi caching browser. |

### 2.3 Infrastruktur, Database & Layanan Eksternal
- **MySQL 8.4 LTS (InnoDB):** Database relasional utama; dipilih karena dukungan transaksi ACID penuh dan row-level locking (`SELECT ... FOR UPDATE`) untuk pencegahan double booking.
- **Redis:** Menyimpan cache aplikasi (`CACHE_STORE=redis`), cache permission Spatie, dan antrean background job (`QUEUE_CONNECTION=redis`) di Railway.
- **DOKU Checkout API:** Payment gateway resmi yang diintegrasikan melalui `App\Modules\Billing\Gateways\DokuCheckoutGateway` dan webhook `DokuWebhookController` dengan verifikasi tanda tangan HMAC-SHA256.
- **Railway (Nixpacks):** Platform PaaS untuk hosting service `web`, `MySQL`, `Redis`, serta opsional `queue-worker` dan `scheduler` dengan HTTPS otomatis.

---

## BAB 3: Arsitektur Sistem & Peta Struktur Direktori

### 3.1 Diagram Arsitektur Tingkat Tinggi

```mermaid
flowchart TB
    subgraph Client["Browser Pengguna (Pelanggan & 6 Peran Staf)"]
        UI["React 19 + TypeScript + Tailwind v4<br/>(Inertia.js SPA + Lazy MapLibre GL)"]
    end

    subgraph Railway["Railway Platform (Modular Monolith — Laravel 12)"]
        Web["Service: web<br/>scripts/railway-web.sh<br/>(HTTP + Inertia + Webhook)"]
        Worker["Service: queue-worker<br/>scripts/railway-worker.sh"]
        Sched["Service: scheduler<br/>scripts/railway-scheduler.sh<br/>(maintenance:check-due & movara:send-reminders)"]

        subgraph Modules["13 Domain Modules (app/Modules/*)"]
            MCore["Reservation • Rental • Fleet • Identity • Branches"]
            MFin["Billing • Pricing (+PromoVoucher)"]
            MIntel["Risk • Intelligence (BI/DSS) • Maintenance • Monitoring"]
            MSup["Notification • Audit"]
        end

        Web --> Modules
        Worker --> Modules
        Sched --> Modules
    end

    subgraph Data["Data & Storage Layer"]
        MySQL[("MySQL 8.4 LTS<br/>(InnoDB + Row Lock)")]
        Redis[("Redis<br/>(Cache & Queue via Predis)")]
        Storage[("Storage Disk<br/>(public/local atau S3/R2)")]
    end

    subgraph External["Layanan Pihak Ketiga"]
        DOKU["DOKU Checkout API<br/>(Payment Request & HMAC Webhook)"]
        WA["WhatsApp Deep Link<br/>(wa.me Pre-filled Chat)"]
        MapTiles["MapLibre Tile Server"]
    end

    UI <-->|"HTTPS / Inertia JSON"| Web
    UI -->|"Pre-filled URL"| WA
    UI -->|"Vector Tiles (khusus /monitoring)"| MapTiles
    Modules --> MySQL
    Modules --> Redis
    Modules --> Storage
    MFin <-->|"HTTPS API + HMAC-SHA256 Webhook"| DOKU
```

### 3.2 Pohon Direktori & Tanggung Jawab Folder Inti

```text
movara/
├── app/
│   ├── Console/Commands/
│   │   └── SendOperationalRemindersCommand.php   # Cron pengingat H-1 ambil, H-3j kembali, auto-expire
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── CatalogController.php             # Katalog B2C, kalender ketersediaan, rating & ulasan
│   │   │   ├── DashboardController.php           # Router dashboard berdasarkan 7 peran pengguna
│   │   │   ├── ReportExportController.php        # Ekspor CSV UTF-8 BOM (Billing, BI, Audit)
│   │   │   └── Auth/ & Settings/                 # Autentikasi & pengaturan akun Laravel Starter Kit
│   │   └── Middleware/
│   │       └── HandleInertiaRequests.php         # Shared props: auth, roles, permissions, branches, flash, unreadNotificationsCount
│   ├── Models/User.php                           # Model user + relasi branches(), customer(), Spatie HasRoles
│   ├── Modules/                                  # 13 modul domain terisolasi (Modular Monolith)
│   │   ├── Audit/                                # AuditLogger, AuditLogController, LogAuthenticationActivity
│   │   ├── Billing/                              # Invoice, Payment, Refund, DokuCheckoutGateway, ProcessDokuNotification
│   │   ├── Branches/                             # Model Branch (entitas cabang)
│   │   ├── Fleet/                                # Vehicle, VehicleCategory, FleetTimelineController, SyncVehicleStatusFromMaintenance
│   │   ├── Identity/                             # Customer, CustomerDocument, Membership, RBAC, PermissionMatrix
│   │   ├── Intelligence/                         # BiDashboardService, DssAnalyzerService, DatabaseBiMetricsSource
│   │   ├── Maintenance/                          # MaintenanceSchedule, WorkOrder, SparePart, PredictiveMaintenanceService
│   │   ├── Monitoring/                           # GpsDevice, Geofence, GeofenceGeometryService, GpsIngestionService
│   │   ├── Notification/                         # NotificationService, InAppChannelAdapter, SendOperationalNotifications
│   │   ├── Pricing/                              # PricingCalculator, PricingRuleService, PromoVoucherService
│   │   ├── Rental/                               # RentalTransaction, StartRental, ReturnRental, CompleteRental
│   │   ├── Reservation/                          # CreateReservation, AvailabilityService, VehicleLock, Cancel/Reschedule
│   │   └── Risk/                                 # RiskEvaluator, DatabaseRiskSignals, RiskReviewService
│   ├── Providers/AppServiceProvider.php          # Dependency Injection bindings, Policy mapping, Event listeners
│   └── Shared/                                   # Kontrak lintas modul (Contracts/) & ScopedByBranch trait
├── bootstrap/app.php                             # Konfigurasi routing, healthcheck /up, trustProxies, pengecualian CSRF webhook
├── config/                                       # Konfigurasi Laravel + doku.php, reservation.php, permission.php
├── database/
│   ├── migrations/                               # 51 file migrasi skema database
│   └── seeders/                                  # RolePermissionSeeder, PricingRiskDraftSeeder, MembershipLevelSeeder, DemoSeeder, FleetDemoSeeder, OperationalDemoSeeder
├── docs/                                         # decision-log.md, deployment.md, CONTRIBUTING.md, LAPORAN_AKHIR_PROYEK.md
├── public/images/movara/                         # Aset fotografi lokal showroom & armada (city, mpv, suv, auth)
├── resources/
│   ├── css/app.css                               # Design tokens MOVARA, tema terang/gelap, preset warna, @media print
│   └── js/
│       ├── components/                           # Komponen reusable (studio-ui, signature-pad, availability-calendar, dashboards/*, ui/*)
│       ├── hooks/                                # use-appearance.tsx, use-initials.tsx, use-mobile.tsx
│       ├── layouts/                              # AppLayout (switcher), CustomerPortalLayout, AppSidebarLayout, AuthLayout
│       ├── lib/                                  # labels.ts (humanizer ID), navigation.ts (RBAC sidebar), whatsapp.ts
│       └── pages/                                # Seluruh halaman Inertia (welcome, catalog, reservations, rentals, billing, maintenance, monitoring, pricing, risk, bi, dss, admin, audit, notifications, settings, auth)
├── routes/                                       # web.php, fleet.php, rental.php, auth.php, settings.php, console.php
├── scripts/                                      # railway-web.sh, railway-worker.sh, railway-scheduler.sh
├── tests/Feature/                                # 166 tes otomatis mencakup seluruh modul & alur End-to-End
├── nixpacks.toml & railway.json                  # Konfigurasi build & deploy Railway
└── vite.config.js                                # Konfigurasi Vite 6, HMR 127.0.0.1, dan manualChunks code-splitting
```

### 3.3 Pola Desain & Arsitektur yang Digunakan
1. **Modular Monolith (`app/Modules/*`):** Setiap domain bisnis memiliki folder sendiri berisi `Models/`, `Enums/`, `Services/`, `Http/Controllers/`, `Policies/`, dan `Events/` sehingga kode tetap terstruktur rapi tanpa kompleksitas deployment *microservices*.
2. **Dependency Inversion via Shared Contracts (`app/Shared/Support/Contracts/*`):** Modul tidak saling mengikat langsung pada implementasi konkret. Contoh di `AppServiceProvider::register()`:
   - `PaymentGateway::class` → `DokuCheckoutGateway::class`
   - `VehicleEligibility::class` → `CompositeVehicleEligibility::class`
   - `RiskSignals::class` → `DatabaseRiskSignals::class`
   - `BiMetricsSource::class` → `DatabaseBiMetricsSource::class`
   Pola ini mempermudah *mocking* saat testing dan penggantian provider di masa depan.
3. **Service / Action Class Pattern:** Logika bisnis kompleks dipisahkan dari Controller ke kelas layanan tunggal (`CreateReservation`, `StartRental`, `ReturnRental`, `CompleteRental`, `CreateInvoiceForReservation`, `ProcessDokuNotification`), membuat Controller tetap tipis dan mudah diuji.
4. **Event-Driven Cross-Module Sync (`AppServiceProvider::boot()`):** Perubahan status *Work Order* memancarkan `MaintenanceWorkOrderStatusChanged` yang ditangkap oleh `SyncVehicleStatusFromMaintenance` untuk otomatis mengubah status kendaraan di modul Fleet, tanpa modul Maintenance harus memodifikasi tabel Fleet secara langsung.
5. **Branch Scoping via Trait (`ScopedByBranch`):** Query Eloquent pada modul operasional memanggil `->visibleTo($user)` untuk membatasi data sesuai cabang milik pengguna (kecuali Owner/Admin global).

---

## BAB 4: Desain Database & Model Data

Database MOVARA terdiri dari **51 file migrasi** di `database/migrations/` yang membentuk tabel-tabel inti berikut pada MySQL 8.4 LTS (InnoDB).

### 4.1 Diagram ERD Inti (Mermaid)

```mermaid
erDiagram
    users ||--o| customers : "memiliki profil"
    users }o--o{ branches : "ditugaskan via user_branch"
    users ||--o{ audit_logs : "melakukan aksi"
    users ||--o{ notifications : "menerima"

    customers ||--o{ customer_documents : "mengunggah"
    customers ||--o{ customer_memberships : "memiliki"
    membership_levels ||--o{ customer_memberships : "mendefinisikan"
    customers ||--o{ customer_reviews : "menulis"

    branches ||--o{ vehicles : "memiliki armada"
    vehicle_categories ||--o{ vehicles : "mengelompokkan"
    vehicles ||--o{ vehicle_status_histories : "riwayat status"

    customers ||--o{ reservations : "memesan"
    vehicles ||--o{ reservations : "dipesan pada"
    branches ||--o{ reservations : "cabang pickup/return"
    reservations ||--o{ reservation_status_histories : "riwayat status"
    reservations ||--o{ reservation_changes : "ubah jadwal"
    reservations ||--o{ reservation_price_components : "snapshot harga"
    pricing_rule_sets ||--o{ reservation_price_components : "acuan aturan"

    reservations ||--o| rental_transactions : "menjadi sewa"
    rental_transactions ||--o{ rental_inspections : "inspeksi pickup/return"
    rental_transactions ||--o{ rental_damage_reports : "laporan kerusakan"
    rental_transactions ||--o{ rental_charges : "biaya tambahan/denda"

    reservations ||--o{ invoices : "ditagihkan"
    invoices ||--o{ invoice_items : "rincian baris"
    invoices ||--o{ payments : "upaya bayar DOKU"
    payments ||--o{ payment_notifications : "log webhook DOKU"
    payments ||--o{ refunds : "pengembalian dana"

    vehicles ||--o{ maintenance_schedules : "jadwal rutin"
    vehicles ||--o{ maintenance_work_orders : "tugas bengkel"
    vehicles ||--o{ maintenance_predictions : "prediksi servis"
    maintenance_work_orders ||--o{ maintenance_spare_part_usages : "pakai suku cadang"
    spare_parts ||--o{ maintenance_spare_part_usages : "referensi part"

    vehicles ||--o{ gps_devices : "dipasang perangkat"
    vehicles ||--o{ vehicle_locations : "titik GPS"
    branches ||--o{ geofences : "area cabang"
    geofences ||--o{ geofence_events : "kejadian masuk/keluar"

    customers ||--o{ risk_assessments : "dinilai risiko"
    risk_rule_sets ||--o{ risk_assessments : "aturan bobot"
    risk_assessments ||--o{ risk_assessment_factors : "skor per faktor"
    risk_assessments ||--o{ risk_reviews : "tinjauan manual"
```

### 4.2 Daftar Lengkap Tabel, Kolom Kunci & Relasi

#### A. Identitas, Cabang & Akses (`Identity`, `Branches`, `Audit`)
- **`users`**: Akun login (`id`, `name`, `email` unique, `password`, `phone`, `status`). Relasi `belongsToMany` ke `branches` melalui `user_branch` (`is_primary`) dan `hasOne` ke `customers`.
- **`permissions`, `roles`, `model_has_permissions`, `model_has_roles`, `role_has_permissions`**: Tabel standar Spatie Permission (`2026_12_05_130910_create_permission_tables.php`, sudah dibuat idempoten dengan `Schema::hasTable`).
- **`branches`**: Data cabang (`code` unique seperti `MKS`, `GWA`, `name`, `address`, `is_active`).
- **`customers`**: Profil penyewa (`user_id`, `address`, `verification_status`, `account_status`).
- **`customer_documents`**: Dokumen KTP/SIM (`customer_id`, `document_type`, `storage_path`, `verification_status`, `rejection_reason`, `expires_at`).
- **`membership_levels` & `customer_memberships`**: Tingkat keanggotaan (`code`, `name`, `discount_rate`) dan histori keaktifan member per pelanggan.
- **`customer_reviews`**: Ulasan pasca-sewa (`customer_id`, `rental_id`, `rating` 1–5, `review_text`, `status`, unique per `(customer_id, rental_id)`).
- **`audit_logs`**: Catatan aktivitas (`user_id`, `branch_id`, `module`, `action`, `record_id`, `old_values` JSON, `new_values` JSON, `ip_address`).
- **`media_attachments`**: Tabel polimorfik penyimpanan foto inspeksi/kerusakan (`owner_type`, `owner_id`, `storage_disk`, `storage_path`).

#### B. Armada, Reservasi & Penyewaan (`Fleet`, `Reservation`, `Rental`)
- **`vehicle_categories`**: Kategori unit (`code` unique: `CITY`/`MPV`/`SUV`, `name`, `base_daily_rate`).
- **`vehicles`**: Master armada (`vehicle_code` unique, `plate_number` unique, `vehicle_category_id`, `branch_id`, `brand`, `model`, `year`, `transmission`, `seat_capacity`, `odometer_km`, `daily_rate`, `status`, `condition`, soft delete).
- **`vehicle_status_histories`**: Jejak audit perubahan status unit.
- **`reservations`**: Pemesanan kendaraan (`booking_code` unique `MVR-...`, `customer_id`, `vehicle_id`, `branch_id`, `return_branch_id`, `start_at`, `end_at`, `status`, `quoted_total`, `currency`, `promo_code`, `promo_discount`, `hold_expires_at`, `cancelled_at`). Memiliki composite index `reservations_vehicle_period_idx(vehicle_id, start_at, end_at, status)` untuk mempercepat pengecekan bentrok tanggal.
- **`reservation_status_histories` & `reservation_changes`**: Histori transisi status dan pengajuan *reschedule* (`new_start_at`, `new_end_at`, `status`, `reason`).
- **`rental_transactions`**: Transaksi sewa aktual (`rental_code` unique, `reservation_id` unique, `vehicle_id`, `open_vehicle_id` unique nullable — **penjaga tingkat database** agar satu kendaraan tidak pernah memiliki dua transaksi sewa aktif sekaligus, `start_odometer_km`, `end_odometer_km`, `picked_up_at`, `returned_at`, `completed_at`, `status`).
- **`rental_inspections`**: Inspeksi Pickup & Return (`rental_transaction_id`, `type`, `odometer_km`, `condition`, `fuel_level_percent`, `notes`, `signature_path` untuk tanda tangan digital e-BAST).
- **`rental_damage_reports` & `rental_charges`**: Laporan kerusakan unit (`severity`, `part`, `estimated_cost`) dan biaya tambahan/denda (`type`, `amount`).

#### C. Tarif, Promo & Pembayaran (`Pricing`, `Billing`)
- **`pricing_rule_sets` & `reservation_price_components`**: Versi aturan tarif dinamis (`code`, `version`, `formula_key`, `config_json`, `is_active`) dan snapshot rincian harga per reservasi agar perubahan aturan di masa depan tidak mengubah transaksi lama.
- **`promo_vouchers`**: Kode promo pelanggan (`code` unique, `name`, `discount_type` `percent`|`fixed`, `discount_value`, `min_days`, `max_discount`, `quota`, `used_count`, `valid_from`, `valid_until`, `is_active`).
- **`invoices` & `invoice_items`**: Tagihan (`invoice_number` unique, `customer_id`, `reservation_id`, `rental_id`, `branch_id`, `subtotal`, `discount_total`, `additional_charges`, `total_amount`, `status`, `issued_at`, `due_at`, `paid_at`) beserta baris rinciannya (`pricing_component`, `promo_voucher`, `reservation`).
- **`payments`, `payment_notifications`, `refunds`**: Upaya pembayaran DOKU (`merchant_order_id`, `provider_reference`, `payment_url`, `status`, `verified_at`), log webhook tersanitasi (`provider_event_key`, `signature_valid`, `processing_status`), dan refund 2 tahap (`requested` → `approved`/`rejected` → `processed`).

#### D. Perawatan, GPS, Risiko, Notifikasi & Analitik (`Maintenance`, `Monitoring`, `Risk`, `Notification`, `Intelligence`)
- **`maintenance_schedules`, `maintenance_work_orders`, `spare_parts`, `maintenance_spare_part_usages`, `maintenance_predictions`**: Pengelolaan jadwal servis, work order bengkel, pemakaian suku cadang, dan hasil prediksi servis `rule_baseline_v1`.
- **`gps_devices`, `vehicle_locations`, `geofences`, `geofence_events`**: Pemetaan perangkat GPS, histori titik koordinat, poligon GeoJSON geofence, serta catatan kejadian `entered`/`exited`.
- **`risk_rule_sets`, `risk_assessments`, `risk_assessment_factors`, `risk_reviews`**: Aturan bobot 5 faktor risiko (total wajib 100%), skor per transaksi (0–100), rincian bobot per faktor, dan keputusan tinjauan manual.
- **`notifications` & `notification_deliveries`**: Notifikasi in-app dengan `idempotency_key` unik untuk mencegah duplikasi pengiriman, serta status pengiriman per kanal.
- **`dss_analysis_runs`**: Menyimpan snapshot hasil analisis DSS (`analysis_type`, `period_start`, `period_end`, `result_json`).

### 4.3 Manajemen Skema, Migrasi & Seeding
- **Migrasi:** Dijalankan otomatis saat container web start melalui `scripts/railway-web.sh` (`php artisan migrate --force`). Integrasi foreign key lintas modul dipisahkan pada migrasi `2026_12_07_100000_add_customer_vehicle_foreign_keys.php` dan `2026_12_07_140000_add_invoice_customer_rental_foreign_keys.php`.
- **Seeding Terstruktur:**
  - **Produksi:** `RolePermissionSeeder` (7 role & semua permission), `PricingRiskDraftSeeder` (aturan Tarif & Risiko v1 aktif), dan `MembershipLevelSeeder` (level member).
  - **Lokal / Staging Demo:** `DemoSeeder` memanggil 3 seeder dasar di atas + `FleetDemoSeeder` (6 unit mobil) + `OperationalDemoSeeder` (3 reservasi, 3 invoice, 2 work order, 2 jadwal servis, 1 risk assessment, 4 notifikasi, dan 2 voucher promo `MOVARA10` & `HEMAT50K`). `DemoSeeder` dan `OperationalDemoSeeder` dilindungi guard `if (app()->isProduction()) return;` agar tidak pernah mencemari database produksi, dan `OperationalDemoSeeder` juga melompati `app()->runningUnitTests()` agar tidak mengganggu isolasi tes integrasi.

---

## BAB 5: Bedah Alur Fitur End-to-End (Data Flow)

### 5.1 Alur 1: Pemesanan Mobil 1 Langkah + Kode Promo → Langsung ke Invoice
`Aksi User di UI -> Komponen/State -> Validasi -> Request Controller -> Service & DB Lock -> Response -> Update UI`

1. **Aksi User di UI:** Pelanggan membuka `/catalog/{vehicle}` (`resources/js/pages/catalog/show.tsx`), melihat kalender ketersediaan (`AvailabilityCalendar`), mengatur tanggal `start_at`–`end_at`, mengetik kode promo (mis. `MOVARA10`), lalu mengklik **Pakai** dan **Pesan Mobil Sekarang**.
2. **Validasi Promo Real-Time:** `handleCheckPromo()` mengirim `POST /catalog/promo/validate` → `PromoVoucherController::validateCode()` → `PromoVoucherService::evaluate()` mengecek status aktif, masa berlaku, kuota, dan durasi minimal, lalu mengembalikan JSON potongan harga untuk pratinjau langsung di panel kanan.
3. **Submit Booking:** `useForm` Inertia mengirim `POST /reservations` dengan `redirect_to_invoice: true` dan `promo_code` ke `ReservationController::store()`.
4. **Validasi & Otorisasi:** `Gate::authorize('create', Reservation::class)` + `$request->validate(...)` + cek akses cabang untuk staf.
5. **Transaksi & Locking Database:** `CreateReservation::handle()` memanggil:
   - `CustomerEligibilityService::isEligible($customerId)` (cek akun aktif & dokumen terverifikasi).
   - `VehicleLock::transaction($vehicleId, ...)` menjalankan `SELECT ... FOR UPDATE` pada baris `vehicles` di dalam `DB::transaction()`.
   - `AvailabilityService::isAvailable()` memeriksa tidak ada reservasi bentrok dan `CompositeVehicleEligibility` memastikan kendaraan tidak sedang diblokir bengkel.
   - `RiskEvaluator::assess()` menghitung skor 5 faktor risiko; jika `CRITICAL`, status reservasi langsung diubah menjadi `on_hold`.
   - `PricingCalculator::calculate()` + `PriceSnapshotService::store()` menyimpan snapshot harga di `reservation_price_components`.
   - Jika `promo_code` diisi, `PromoVoucherService::evaluate()` memotong `quoted_total`, menyimpan `promo_code` & `promo_discount`, lalu `increment('used_count')` secara atomik.
6. **Penerbitan Invoice Otomatis:** Karena `redirect_to_invoice` bernilai `true`, `ReservationController::store()` langsung memanggil `CreateInvoiceForReservation::handle($reservation->id, $user->id)` yang menyalin seluruh komponen harga + baris `"Voucher Promo ({code})"` ke tabel `invoices` & `invoice_items`.
7. **Response & Update UI:** Controller mengembalikan `redirect()->route('billing.invoices.show', $invoice)` dengan flash sukses; Inertia langsung merender `resources/js/pages/billing/show.tsx` siap bayar via DOKU atau cetak PDF.

```mermaid
sequenceDiagram
    actor Customer
    participant UI as catalog/show.tsx
    participant PromoCtrl as PromoVoucherController
    participant ResCtrl as ReservationController
    participant Creator as CreateReservation
    participant Lock as VehicleLock (MySQL)
    participant InvSvc as CreateInvoiceForReservation

    Customer->>UI: Isi tanggal + kode "MOVARA10", klik "Pakai"
    UI->>PromoCtrl: POST /catalog/promo/validate
    PromoCtrl-->>UI: JSON { valid: true, discount_amount }
    Customer->>UI: Klik "Pesan Mobil Sekarang"
    UI->>ResCtrl: POST /reservations (redirect_to_invoice: true)
    ResCtrl->>Creator: handle(..., promoCode)
    Creator->>Lock: transaction(vehicleId) [SELECT FOR UPDATE]
    Lock-->>Creator: Lock acquired
    Creator->>Creator: AvailabilityService + RiskEvaluator + PricingCalculator + PromoVoucherService
    Creator-->>ResCtrl: Reservation tersimpan (quoted_total terpotong)
    ResCtrl->>InvSvc: handle(reservation_id)
    InvSvc-->>ResCtrl: Invoice + InvoiceItems (termasuk baris Voucher)
    ResCtrl-->>UI: 302 Redirect -> /billing/invoices/{invoice}
```

### 5.2 Alur 2: Pembayaran DOKU Checkout & Verifikasi Webhook HMAC
1. **Inisiasi Pembayaran:** Di `resources/js/pages/billing/show.tsx`, pelanggan mengklik **Bayar Sekarang via DOKU** → `POST /billing/invoices/{invoice}/payments` → `BillingController::createPayment()`.
2. **Pemanggilan Gateway:** `DokuCheckoutGateway` mengirim payload order ke `POST {DOKU_BASE_URL}/checkout/v1/payment` dengan header `Client-Id`, `Request-Id`, `Request-Timestamp`, dan `Signature` HMAC-SHA256. URL checkout disimpan di tabel `payments` (`status = PENDING`), lalu browser diarahkan ke halaman DOKU.
3. **Browser Return URL (Tidak Mengubah Status):** Saat selesai di DOKU, browser kembali ke `GET /billing/payments/return` (`BillingController::paymentReturn()`). Sesuai aturan keamanan (`PaymentCheckoutTest`), URL return **tidak pernah** mengubah status menjadi `PAID`.
4. **Server-to-Server Webhook:** Server DOKU mengirim `POST /webhooks/doku/notification` (dikecualikan dari CSRF di `bootstrap/app.php`) → `DokuWebhookController::handle()` → `ProcessDokuNotification::handle()`:
   - Memverifikasi tanda tangan HMAC-SHA256 menggunakan `DOKU_SECRET_KEY`. Jika tidak valid, dicatat di `payment_notifications` (`signature_valid = false`) tanpa membocorkan secret dan ditolak dengan HTTP `401`.
   - Mengecek kecocokan nominal & mata uang serta idempotensi (webhook ganda tidak diproses dua kali).
   - Memperbarui `payments.status = PAID`, `invoices.status = PAID` (`paid_at = now()`), dan otomatis mengubah `reservations.status = confirmed`.

```mermaid
sequenceDiagram
    actor Customer
    participant BillingUI as billing/show.tsx
    participant BillingCtrl as BillingController
    participant DokuGW as DokuCheckoutGateway
    participant DOKU as DOKU API Server
    participant Webhook as DokuWebhookController
    participant Proc as ProcessDokuNotification
    participant DB as MySQL

    Customer->>BillingUI: Klik "Bayar Sekarang via DOKU"
    BillingUI->>BillingCtrl: POST /billing/invoices/{id}/payments
    BillingCtrl->>DokuGW: createCheckout(invoice)
    DokuGW->>DOKU: POST /checkout/v1/payment (HMAC-SHA256)
    DOKU-->>DokuGW: payment_url
    DokuGW-->>BillingCtrl: Simpan Payment (PENDING)
    BillingCtrl-->>Customer: Redirect ke DOKU Checkout
    Customer->>DOKU: Selesaikan pembayaran
    DOKU->>Webhook: POST /webhooks/doku/notification
    Webhook->>Proc: handle(rawBody, headers)
    Proc->>Proc: Verifikasi HMAC + cek nominal + cek idempotensi
    Proc->>DB: Update Payment=PAID, Invoice=PAID, Reservation=Confirmed
    Proc-->>DOKU: 200 OK
```

### 5.3 Alur 3: Siklus Operasional Sewa (Pickup → Return → Complete) + e-BAST
1. **Pickup (`/reservations/{reservation}/pickup`):** Admin Rental membuka `resources/js/pages/rentals/pickup.tsx`, mengisi odometer awal, memilih level BBM (`25%`–`100%`), mengunggah minimal 1 foto kondisi unit, dan meminta pelanggan menggoreskan tanda tangan digital pada `SignaturePad`.
2. **Penyimpanan Pickup:** `RentalController::pickup()` memvalidasi lewat `PickupRequest` → `StartRental::handle()` membuat baris `rental_transactions` (`status = active`, `open_vehicle_id = vehicle_id`), membuat `rental_inspections` + menyimpan foto ke `media_attachments`, dan mengubah `vehicles.status = rented`. Selanjutnya `RentalController::saveCustomerSignature()` mendekode PNG base64 dari `customer_signature` ke `storage/app/public/inspections/signatures/{uuid}.png` dan menyimpannya di `rental_inspections.signature_path`.
3. **Return (`/rentals/{rental}/return`):** Di `resources/js/pages/rentals/return.tsx`, jarak tempuh dihitung live (`odometerAkhir - start_odometer_km`). Admin dapat menambah laporan kerusakan (`damages`) dan biaya tambahan (`charges`) serta tanda tangan pengembalian. `RentalController::recordReturn()` memanggil `ReturnRental::handle()` yang menolak jika `odometer_km < start_odometer_km`; bila ada kerusakan `major`, unit otomatis diarahkan ke perawatan (`maintenance`).
4. **Complete (`/rentals/{rental}/complete`):** `CompleteRental::handle()` mengosongkan `open_vehicle_id = null`, menandai rental `completed`, dan melepaskan kendaraan kembali ke `available` (kecuali sedang diblokir perawatan).

```mermaid
sequenceDiagram
    actor Admin as Admin Rental
    participant UI as pickup.tsx / return.tsx
    participant Ctrl as RentalController
    participant Svc as StartRental / ReturnRental / CompleteRental
    participant DB as MySQL

    Admin->>UI: Isi odometer, BBM, foto, tanda tangan e-BAST
    UI->>Ctrl: POST /reservations/{id}/pickup (multipart)
    Ctrl->>Svc: StartRental::handle()
    Svc->>DB: Insert rental_transactions (open_vehicle_id), inspections, Vehicle=rented
    Ctrl->>DB: Simpan PNG signature -> inspections.signature_path
    Admin->>UI: Catat pengembalian + kerusakan/biaya + e-BAST
    UI->>Ctrl: POST /rentals/{id}/return
    Ctrl->>Svc: ReturnRental::handle()
    Svc->>DB: Validasi odometer >= start, simpan damage & charges
    Admin->>Ctrl: POST /rentals/{id}/complete
    Ctrl->>Svc: CompleteRental::handle()
    Svc->>DB: Set status=completed, open_vehicle_id=null, Vehicle=available/maintenance
```

### 5.4 Ringkasan Alur Fitur Utama Lainnya
- **Perawatan & Sinkronisasi Armada:** `MaintenanceController::storeWorkOrder()` → memancarkan `MaintenanceWorkOrderStatusChanged` → `SyncVehicleStatusFromMaintenance` otomatis memindahkan `vehicles.status` ke `maintenance`, dan hanya melepaskannya kembali ke `available` setelah `verifyWorkOrder()` dinyatakan `inspection_passed = true` tanpa work order terbuka lain.
- **Pemantauan GPS & Geofence:** `MonitoringController::ingestWebhook()` / `simulatePayload()` → `GpsIngestionService` menyimpan `vehicle_locations` → `GeofenceService` memanggil `GeofenceGeometryService` (algoritma *point-in-polygon*) → mencatat `geofence_events` (`entered`/`exited`) dan memancarkan `GeofenceEventDetected` → `SendOperationalNotifications::handleGeofenceDetected()`.
- **Ekspor CSV & Pengingat Otomatis:** `ReportExportController::{invoices,bi,audit}()` melakukan *streaming* CSV ber-header UTF-8 BOM (`\xEF\xBB\xBF`) agar kolom & karakter Indonesia rapi saat dibuka di Microsoft Excel. `SendOperationalRemindersCommand` (`movara:send-reminders`) berjalan tiap jam via `routes/console.php` untuk menandai reservasi kedaluwarsa dan membuat notifikasi H-1 ambil / H-3 jam kembali secara idempoten.

---

## BAB 6: Autentikasi, Otorisasi & Keamanan

### 6.1 Mekanisme Autentikasi & Manajemen Sesi
- **Registrasi & Login:** Menggunakan Laravel Session Authentication berbasis cookie terenkripsi (`routes/auth.php`, `app/Http/Controllers/Auth/*`). Password di-hash otomatis dengan `bcrypt` melalui cast `'password' => 'hashed'` pada `App\Models\User`.
- **Audit Login/Logout Otomatis:** `AppServiceProvider::boot()` mendaftarkan `Event::listen(Login::class, ...)` dan `Event::listen(Logout::class, ...)` ke `App\Modules\Audit\Listeners\LogAuthenticationActivity`, sehingga setiap login/logout sukses tercatat ke `audit_logs` bersama IP asli klien (didukung `$middleware->trustProxies(at: '*')` di `bootstrap/app.php`).
- **Proteksi Route & CSRF:** Seluruh rute operasional dibungkus middleware `auth` di `routes/web.php`, `routes/fleet.php`, dan `routes/rental.php`. Hanya 2 endpoint webhook eksternal yang dikecualikan dari CSRF:
  1. `POST /webhooks/doku/notification` (dikecualikan di `bootstrap/app.php`, diamankan oleh verifikasi HMAC-SHA256 `ProcessDokuNotification`).
  2. `POST /api/monitoring/gps/ingest` (dikecualikan di `routes/web.php`, ditujukan untuk perangkat/gateway GPS).

### 6.2 Otorisasi Berlapis (RBAC + Policy + Branch Scoping)
MOVARA menerapkan **3 lapis otorisasi**:
1. **Permission Check (Spatie):** Dicek lewat `$user->can('...')` atau `abort_unless(...)` berdasarkan `PermissionMatrix`.
2. **Model Policies (14 Policy di `AppServiceProvider::boot()`):** `ReservationPolicy`, `CustomerPolicy`, `CustomerDocumentPolicy`, `NotificationPolicy`, `InvoicePolicy`, `PaymentPolicy`, `RefundPolicy`, `VehiclePolicy`, `VehicleCategoryPolicy`, `RentalTransactionPolicy`, `MaintenancePolicy`, `MonitoringPolicy`.
3. **Isolasi Cabang (`ScopedByBranch` & `$user->canAccessBranch($branchId)`):** Mencegah staf cabang Makassar melihat atau memodifikasi data cabang Gowa, sementara Owner & System Administrator memiliki akses lintas cabang.

### 6.3 Daftar Lengkap Environment Variables (Tanpa Nilai Rahasia)

| Kategori | Nama Key | Fungsi di Proyek MOVARA |
| :--- | :--- | :--- |
| **Aplikasi** | `APP_NAME`, `APP_ENV`, `APP_KEY`, `APP_DEBUG`, `APP_URL` | Identitas aplikasi, mode (`local`/`staging`/`production`), kunci enkripsi sesi/cookie, dan URL dasar untuk redirect & aset. |
| **Database** | `DB_CONNECTION`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | Koneksi ke MySQL 8.4 LTS (di Railway direferensikan ke `${{MySQL.*}}`). |
| **Cache, Session & Queue** | `SESSION_DRIVER`, `SESSION_SECURE_COOKIE`, `CACHE_STORE`, `QUEUE_CONNECTION`, `REDIS_CLIENT`, `REDIS_URL`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | Mengatur sesi HTTPS aman (`SESSION_SECURE_COOKIE=true`), cache & antrean Redis via `predis` (`config/database.php`). |
| **Storage / Object Storage** | `FILESYSTEM_DISK`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET`, `AWS_ENDPOINT`, `AWS_USE_PATH_STYLE_ENDPOINT` | Menentukan disk penyimpanan dokumen KTP/SIM & foto inspeksi (`local`/`public` lokal atau `s3` Cloudflare R2/AWS S3 di produksi). |
| **DOKU Checkout** | `DOKU_ENV`, `DOKU_CLIENT_ID`, `DOKU_SECRET_KEY`, `DOKU_BASE_URL`, `DOKU_PAYMENT_EXPIRY_MINUTES`, `DOKU_NOTIFICATION_URL`, `DOKU_RETURN_URL` | Kredensial API & webhook HMAC DOKU (`config/doku.php`). |
| **Frontend (Vite)** | `VITE_APP_NAME`, `VITE_MOVARA_WHATSAPP_NUMBER` | Nama aplikasi di tab browser dan nomor WhatsApp CS cabang (`resources/js/lib/whatsapp.ts`). |

### 6.4 Validasi Input, Sanitasi & Potensi Celah Keamanan yang Perlu Diwaspadai
- **Yang sudah baik:**
  - Seluruh input form divalidasi ketat dengan Laravel Form Request (`PickupRequest`, `ReturnRentalRequest`, dll.) atau `$request->validate(...)`, dan query menggunakan Eloquent / parameterized bindings (tahan SQL Injection).
  - `AuditLogger` dan `ProcessDokuNotification` otomatis menyembunyikan (*redact*) field rahasia (`password`, `secret`, `token`, `signature`) sebelum masuk database.
  - Foto inspeksi pada `RentalController::photo()` disajikan melalui endpoint terotorisasi (`Gate::authorize('view', $rental)`) dengan header `Cache-Control: private, no-store`.
- **Yang wajib diwaspadai tim sebelum skala besar:**
  1. **Endpoint `POST /api/monitoring/gps/ingest`** saat ini dikecualikan dari CSRF tetapi perlu penambahan autentikasi *bearer token* / HMAC per perangkat GPS sebelum menerima trafik dari internet publik.
  2. **Tanda tangan e-BAST (`inspections/signatures/*.png`)** saat ini disimpan di disk `public`; untuk data sensitif produksi sebaiknya dipindahkan ke disk privat/S3 dan disajikan lewat route terotorisasi seperti `RentalController::photo()`.
  3. **Rate Limiting:** Rute `/catalog/promo/validate` dan `/login` sebaiknya diberi throttle eksplisit (`middleware('throttle:...')`) untuk mencegah *brute-force* kode voucher atau akun.

---

## BAB 7: Arsitektur Frontend, UI/UX & State Management

### 7.1 Struktur Layout & Routing Halaman
- **Layout Switcher Otomatis (`resources/js/layouts/app-layout.tsx`):** Memeriksa `auth.roles` dari Inertia shared props. Jika pengguna berperan `customer`, aplikasi otomatis merender **`CustomerPortalLayout`** (`resources/js/layouts/app/customer-portal-layout.tsx` — navigasi topbar B2C, pill animasi Framer Motion, lonceng notifikasi unread, footer bantuan). Untuk 6 peran staf lainnya, aplikasi merender **`AppSidebarLayout`** (sidebar kiri terkelompok oleh `resources/js/lib/navigation.ts -> buildNavGroups(permissions)` + topbar `AppSidebarHeader` dengan shortcut pencarian menu `Ctrl+K`, lonceng notifikasi unread, dan pengatur tema).
- **Dashboard Berbasis Peran (`resources/js/pages/dashboard.tsx`):** Memilih satu dari 6 komponen dashboard khusus di `resources/js/components/dashboards/` (`customer-dashboard.tsx`, `admin-rental-dashboard.tsx`, `finance-dashboard.tsx`, `teknisi-dashboard.tsx`, `executive-dashboard.tsx`, `sysadmin-dashboard.tsx`) berdasarkan `roleView` yang dikirim oleh `DashboardController`.

### 7.2 Design System & Konsistensi Visual
- **Token Warna & Tema (`resources/css/app.css`):** Menggunakan palet otomotif hangat (*warm alabaster* terang & *obsidian* gelap dengan aksen *copper-amber* `#c2410c` / `#ea580c`), 3 preset aksen (`default`, `tangerine`, `soft-pop`) yang disimpan di `localStorage` via `resources/js/hooks/use-appearance.tsx`, serta aturan `@media print` khusus cetak Invoice PDF.
- **Komponen UI Reusable:**
  - `resources/js/components/studio-ui.tsx`: `PageShell`, `PageHeader`, `StatCard`, `StatusBadge`, `DataTableShell`, `EmptyState`, `DonutChart`.
  - `resources/js/lib/labels.ts`: Kamus & pemformat terpusat (`formatStatusLabel`, `formatRoleLabel`, `formatModuleLabel`, `formatActionLabel`, `formatPermissionLabel`, `formatDocumentType`, `formatPricingCode`, `humanizeSystemCode`) yang memastikan tidak ada string sistem `snake_case` atau JSON mentah tampil di layar pengguna.
  - Komponen domain khusus: `VehicleVisual` (foto armada lokal per kategori di `public/images/movara/`), `AvailabilityCalendar`, `SignaturePad`, `MonitoringMap` (lazy-loaded).

### 7.3 State Management, Data Fetching & Penanganan State UI
- **Server-Driven State (Inertia.js):** Tidak memakai Redux/Zustand; sumber kebenaran utama berasal dari props Inertia yang dikirim controller (`usePage<SharedData>()`).
- **Form State & Validasi:** Menggunakan `useForm()` dari `@inertiajs/react` untuk mengelola `data`, `processing` (loading state tombol), `errors` (tampil inline lewat `InputError`), serta `<FlashBanner />` untuk pesan sukses/gagal global.
- **Komunikasi AJAX Ringan:** Khusus pengecekan kode promo di `catalog/show.tsx` memakai `fetch('/catalog/promo/validate')` dengan header `X-XSRF-TOKEN` agar pengguna mendapat umpan balik potongan harga secara instan tanpa reload halaman.
- **Empty & Loading State:** Setiap daftar/tabel memiliki `<EmptyState />` berbahasa Indonesia natural; peta GPS dibungkus `<Suspense fallback={...}>` saat memuat chunk `vendor-maplibre`.

---

## BAB 8: Proses Build, Deployment & Infrastruktur

### 8.1 Konfigurasi Build & Optimasi Bundle
- **Vite (`vite.config.js`):**
  - Mode dev lokal dikunci ke `host: '127.0.0.1'`, `port: 5173`, `cors: true` untuk mencegah masalah CORS IPv6 `[::1]` di Windows Laragon + Vite 6.
  - Mode produksi (`npm run build`) menerapkan `manualChunks` yang memecah vendor besar menjadi chunk terpisah untuk caching jangka panjang: `vendor-maplibre` (~1,1 MB, hanya dimuat lazy di `/monitoring`), `vendor-motion` (~167 kB), `vendor-radix` (~114 kB), dan `vendor-icons` (~45 kB), sehingga `app-layout` hanya **57,9 kB**.
- **Nixpacks (`nixpacks.toml`):** Menginstal `php83`, `php83Packages.composer`, ekstensi `bcmath`, `pdo_mysql`, `redis`, serta `nodejs_22`, lalu menjalankan `composer install --no-dev --optimize-autoloader`, `npm ci`, dan `npm run build`.

### 8.2 Alur Deployment Railway & Skrip Runtime
Konfigurasi di `railway.json` dan `docs/deployment.md` mendukung 3 peran container dari satu repository:
1. **Service `web` (`scripts/railway-web.sh`):** Menjalankan `config:cache`, `route:cache`, `view:cache`, `storage:link || true`, `migrate --force`, lalu `php artisan serve --host=0.0.0.0 --port="${PORT:-8000}"`. Healthcheck Railway memantau `GET /up` (`healthcheckTimeout: 60`).
2. **Service `queue-worker` (`scripts/railway-worker.sh`):** Menjalankan `php artisan queue:work --tries=3 --timeout=90 --sleep=3 --max-time=3600`.
3. **Service `scheduler` (`scripts/railway-scheduler.sh`):** Menjalankan `php artisan schedule:work` (**wajib 1 replica**) untuk mengeksekusi `maintenance:check-due` dan `movara:send-reminders` tiap jam.

### 8.3 Hal Penting Saat Update / Redeploy
- **Domain & SSL:** Custom domain (mis. `movara.namss.my.id`) membutuhkan validasi DNS CNAME oleh Let's Encrypt; jika memakai Cloudflare, setel proxy ke **DNS Only** terlebih dahulu sampai sertifikat aktif.
- **Filesystem Ephemeral:** Container Railway menghapus file lokal saat redeploy; untuk produksi permanen wajib mengaktifkan `FILESYSTEM_DISK=s3` (Cloudflare R2 / AWS S3).
- **Migrasi Aman:** Hindari `migrate:fresh` di server yang sudah berisi data pelanggan; selalu gunakan migrasi baru yang idempoten (*forward-fix*) dan manfaatkan backup MySQL Railway.

---

## BAB 9: Audit Kualitas Kode, Keterbatasan & Technical Debt

Sebagai audit teknis yang jujur, berikut temuan nyata di codebase saat ini yang perlu diketahui seluruh tim agar tidak mengejutkan saat presentasi atau pengembangan lanjutan:

### 9.1 Temuan Jujur & Keterbatasan Saat Ini
1. **Kanal Notifikasi Eksternal Masih Placeholder:** `app/Modules/Notification/` sudah mengirim notifikasi In-App secara penuh (`InAppChannelAdapter`), tetapi pengiriman Email & WhatsApp otomatis masih menggunakan `UnconfiguredExternalChannelAdapter` (mencatat status belum terkonfigurasi, bukan mengirim ke SMTP/WA API).
2. **Keamanan Endpoint GPS Webhook (`/api/monitoring/gps/ingest`):** Endpoint ini dikecualikan dari CSRF agar perangkat GPS dapat mengirim data, tetapi belum memiliki autentikasi *API Key / HMAC signature* per perangkat. Sangat aman untuk demo/simulasi lokal, namun wajib ditambah autentikasi sebelum menerima data GPS publik.
3. **Penyimpanan File pada Container Ephemeral:** `RentalController::saveCustomerSignature()` menyimpan tanda tangan e-BAST ke disk `public` lokal, sedangkan container Railway bersifat sementara (*ephemeral*). Tanpa `FILESYSTEM_DISK=s3` (Cloudflare R2/AWS S3), file foto & tanda tangan yang diunggah di produksi akan hilang setiap kali container redeploy.
4. **Penggunaan `php artisan serve` di `scripts/railway-web.sh`:** `php artisan serve` adalah single-process PHP built-in server. Sangat cukup untuk demo akademik & trafik ringan, namun untuk trafik produksi tinggi (>50 request serentak) sebaiknya diganti dengan **FrankenPHP** atau **Nginx + PHP-FPM**.
5. **Kompleksitas Halaman Besar (*Monolithic Page Components*):** Beberapa halaman seperti `resources/js/pages/maintenance/index.tsx` (~1.250 baris) dan `resources/js/pages/welcome.tsx` (~1.500 baris) menampung banyak modal & seksi dalam satu file. Fungsionalnya solid, tetapi ke depan sebaiknya dipecah menjadi sub-komponen kecil agar lebih mudah dirawat.
6. **Ketergantungan Urutan Eksekusi Seeder & `DemoSeeder` vs `FullSystemDemoSeeder`:** Di `database/seeders/` terdapat `DemoSeeder` (yang memanggil `OperationalDemoSeeder`) sekaligus `FullSystemDemoSeeder` dari iterasi sebelumnya. Tim perlu menyepakati satu seeder kanonis (`DemoSeeder`) dan menghapus/mengarsipkan `FullSystemDemoSeeder` agar tidak membingungkan developer baru.
7. **Prediksi Servis & DSS Bersifat Rule-Based Deterministik:** `PredictiveMaintenanceService` (`rule_baseline_v1`) dan `DssAnalyzerService` tidak menggunakan model *Machine Learning* (Python/scikit-learn), melainkan rumus bobot deterministik berbasis data historis. Ini justru keunggulan dari sisi transparansi & stabilitas demo, namun perlu dijelaskan jujur bila penguji menanyakan metode AI-nya.
8. **Fallback Nomor WhatsApp Hardcoded:** Di `resources/js/lib/whatsapp.ts`, bila `VITE_MOVARA_WHATSAPP_NUMBER` tidak diisi, sistem memakai fallback `'628114100800'`. Pastikan variabel ini diisi sebelum rilis komersial.

### 9.2 Rekomendasi Pengembangan Lanjutan
1. Migrasi server runtime Railway dari `php artisan serve` ke **Nginx + PHP-FPM** atau **Laravel Octane (FrankenPHP)**.
2. Aktifkan **Cloudflare R2 / AWS S3** untuk seluruh upload dokumen, foto inspeksi, dan tanda tangan e-BAST (dengan signed temporary URL).
3. Tambahkan autentikasi token/HMAC pada `POST /api/monitoring/gps/ingest` dan rate limiting (`throttle`) pada endpoint publik/voucher.
4. Pecah file frontend >600 baris (`maintenance/index.tsx`, `monitoring/index.tsx`, `reservations/index.tsx`) menjadi komponen modular per tab/modal.
5. Integrasikan SMTP/Resend atau WhatsApp Business API ke adapter di `app/Modules/Notification/`.

---

## BAB 10: Panduan Belajar Tim & Bank Tanya-Jawab Pertanggungjawaban (Q&A)

### 10.1 Peta Jalur Belajar (Reading Order untuk Anggota Tim)
Jika anggota tim baru ingin memahami seluruh codebase MOVARA dari nol dalam 1–2 hari, ikuti urutan baca ini:

1. **Tahap 1 — Fondasi & Peta Rute (30 menit):**
   - `docs/decision-log.md` (memahami seluruh keputusan arsitektur `D-01` s/d `D-29`)
   - `bootstrap/app.php` & `app/Providers/AppServiceProvider.php` (cara modul saling terhubung)
   - `routes/web.php`, `routes/fleet.php`, `routes/rental.php`, `routes/console.php`
2. **Tahap 2 — Otorisasi & Shared State (30 menit):**
   - `app/Modules/Identity/Support/PermissionMatrix.php`
   - `app/Shared/Support/Concerns/ScopedByBranch.php`
   - `app/Http/Middleware/HandleInertiaRequests.php`
3. **Tahap 3 — Alur Transaksi Inti (1 jam):**
   - `app/Http/Controllers/CatalogController.php` & `resources/js/pages/catalog/show.tsx`
   - `app/Modules/Reservation/Services/CreateReservation.php` & `VehicleLock.php`
   - `app/Modules/Billing/Services/CreateInvoiceForReservation.php` & `ProcessDokuNotification.php`
   - `app/Modules/Rental/Http/Controllers/RentalController.php` (`pickup`, `recordReturn`, `complete`)
4. **Tahap 4 — Modul Cerdas & Operasional (1 jam):**
   - `app/Modules/Pricing/Services/PricingCalculator.php` & `PromoVoucherService.php`
   - `app/Modules/Risk/Services/RiskEvaluator.php` & `DatabaseRiskSignals.php`
   - `app/Modules/Intelligence/Services/BiDashboardService.php` & `DssAnalyzerService.php`
   - `app/Modules/Maintenance/Services/PredictiveMaintenanceService.php`
5. **Tahap 5 — Frontend, Design System & Pengujian (45 menit):**
   - `resources/js/layouts/app-layout.tsx`, `resources/js/components/studio-ui.tsx`, `resources/js/lib/labels.ts`
   - `tests/Feature/Integration/EndToEndCoreFlowTest.php` & `tests/Feature/Billing/DokuWebhookAndRefundTest.php`

---

### 10.2 Bank Tanya-Jawab Pertanggungjawaban Teknis (18 Pertanyaan Kritis)

**1. Mengapa memilih arsitektur Modular Monolith alih-alih Microservices?**
> Untuk skala tim dan proyek rental multi-cabang, *Modular Monolith* (`app/Modules/*`) memberikan pemisahan domain yang tegas (13 modul dengan kontrak di `app/Shared/Support/Contracts/`) sekaligus mempertahankan transaksi database ACID lintas modul (misalnya booking + risk + pricing + voucher dalam satu `DB::transaction()`) tanpa overhead jaringan, distributed transaction, dan biaya deployment microservices.

**2. Bagaimana sistem menjamin tidak terjadi double booking saat dua pelanggan menekan tombol pesan di detik yang sama?**
> Di `app/Modules/Reservation/Services/CreateReservation.php -> handle()`, seluruh proses pengecekan ketersediaan dan insert dibungkus `VehicleLock::transaction($vehicleId, ...)`. Pada MySQL, `VehicleLock` menjalankan `SELECT ... FOR UPDATE` pada baris `vehicles` terkait sehingga transaksi kedua dipaksa menunggu hingga transaksi pertama selesai `COMMIT`, lalu transaksi kedua otomatis ditolak oleh `AvailabilityService::isAvailable()`. Perilaku ini sudah diuji secara paralel nyata di MySQL (`D-24`) dan pada `ReservationTest`.

**3. Bagaimana jika satu kendaraan sudah aktif disewa, bisakah Admin Rental tidak sengaja membuat transaksi rental kedua?**
> Tidak bisa. Selain validasi di `StartRental`, tabel `rental_transactions` memiliki kolom `open_vehicle_id` dengan constraint **`UNIQUE`** (`2026_12_06_210000_create_rental_transactions_table.php`). Kolom ini diisi `vehicle_id` selama sewa aktif dan baru dikosongkan (`null`) saat `CompleteRental::handle()`, sehingga database MySQL sendiri menolak dua sewa aktif pada satu mobil.

**4. Mengapa status tagihan tidak langsung diubah menjadi Lunas ketika pelanggan kembali dari halaman DOKU (`return_url`)?**
> Karena `return_url` berasal dari browser klien yang mudah dimanipulasi (*spoofing*). Sesuai standar keamanan payment gateway (`PaymentCheckoutTest`), `BillingController::paymentReturn()` hanya menampilkan halaman status, sedangkan perubahan status ke `PAID` dan konfirmasi reservasi **hanya** dilakukan oleh server-to-server webhook `DokuWebhookController::handle()` → `ProcessDokuNotification::handle()` setelah verifikasi tanda tangan HMAC-SHA256 dan pengecekan nominal/mata uang lolos.

**5. Bagaimana sistem mencegah webhook DOKU yang dikirim dua kali (retry) memproses pembayaran ganda?**
> `ProcessDokuNotification` menerapkan pengecekan idempotensi berdasarkan kunci event (`payment_notifications.provider_event_key`) dan memeriksa apakah status payment/invoice sudah final (`PAID`), sehingga webhook duplikat atau datang terlambat (*out-of-order*) tidak pernah menduplikasi transaksi atau menurunkan status `PAID` (teruji di `DokuWebhookAndRefundTest`).

**6. Jika Owner mengubah aturan Dynamic Pricing hari ini, apakah harga transaksi pelanggan yang sudah memesan kemarin ikut berubah?**
> Tidak. Saat `CreateReservation` berjalan, `PriceSnapshotService::store()` menyimpan seluruh komponen harga ke `reservation_price_components` dan mengunci `reservations.quoted_total`. `CreateInvoiceForReservation` membaca snapshot tersebut sehingga perubahan `PricingRuleSet` hanya berlaku untuk pemesanan baru.

**7. Mengapa Dynamic Pricing menggunakan perkalian (`multiplicative_v1`) dan bukan penjumlahan?**
> Sesuai pengesahan PM pada `docs/decision-log.md` (`D-22`), formula PR-007 (`Harga Dasar × Durasi × Demand × Season − Diskon Member + Biaya Tambahan`, dengan Risk Multiplier dimatikan = `1.0`) dipilih agar proporsional terhadap tarif tiap kelas mobil (City Car vs SUV). Implementasinya berada di `PricingCalculator::calculate()`.

**8. Bagaimana cara kerja Risk & Fraud Scoring jika data riwayat pelanggan baru masih kosong?**
> `RiskEvaluator::assess()` mengambil 5 sinyal dari `DatabaseRiskSignals`. Jika suatu faktor belum memiliki data (mis. pelanggan baru belum pernah menyewa), `risk_assessment_factors` mencatat `available = false` agar peninjau tahu faktor tersebut belum punya histori, bukan diam-diam dianggap aman tanpa transparansi (`RiskTest`). Total bobot aturan baru juga divalidasi wajib tepat `100%` sebelum bisa diaktifkan.

**9. Mengapa Predictive Maintenance menggunakan aturan deterministik (`rule_baseline_v1`) bukan Machine Learning?**
> Berdasarkan `D-27`, jumlah data historis pada tahap awal operasional belum cukup besar untuk melatih model ML yang akurat. `PredictiveMaintenanceService` memakai sistem skor transparan (0–100) dari odometer, umur unit, frekuensi booking 90 hari, riwayat servis/perbaikan 180 hari, dan biaya perawatan sehingga teknisi dapat langsung melihat **alasan spesifik** (`triggered_factors`) mengapa sebuah mobil perlu diservis.

**10. Bagaimana keterkaitan antara modul Maintenance dan modul Fleet agar mobil rusak tidak bisa disewa?**
> Ada dua mekanisme: (1) Event `MaintenanceWorkOrderStatusChanged` ditangkap oleh `SyncVehicleStatusFromMaintenance` untuk otomatis memindahkan status mobil ke `maintenance` saat work order dibuka dan melepaskannya hanya setelah `verifyWorkOrder` lulus inspeksi; (2) `CompositeVehicleEligibility` memeriksa `MaintenanceBlockService` setiap kali `CreateReservation` dijalankan.

**11. Bagaimana sistem membatasi agar Admin Cabang Makassar tidak bisa mengintip data Cabang Gowa?**
> Setiap model operasional menggunakan trait `App\Shared\Support\Concerns\ScopedByBranch` yang menyediakan scope `->visibleTo($user)` berdasarkan relasi `user_branch`. Selain itu, Policy (`ReservationPolicy`, `VehiclePolicy`, `InvoicePolicy`, `RentalTransactionPolicy`) mengecek `$user->canAccessBranch($model->branch_id)` sebelum mengizinkan aksi baca/ubah/hapus.

**12. Mengapa memakai Inertia.js + React, bukan Blade biasa atau SPA terpisah dengan REST API?**
> Inertia.js (`@inertiajs/react`) memberikan pengalaman SPA yang cepat dan interaktif (seperti perbandingan mobil, kalender ketersediaan, kanvas tanda tangan e-BAST, dan peta MapLibre) tanpa kompleksitas membangun autentikasi token JWT terpisah, CORS API, dan duplikasi validasi, karena controller Laravel mengirim props langsung secara aman lewat sesi server.

**13. Bagaimana cara mencegah kode sistem mentah (`snake_case`) atau informasi rahasia bocor ke pengguna?**
> Di frontend, seluruh status, peran, modul, aksi, izin akses, jenis dokumen, dan kode harga melewati kamus terpusat `resources/js/lib/labels.ts` dan `StatusBadge` di `studio-ui.tsx`. Di backend, `AuditLogger` dan `ProcessDokuNotification` melakukan redaksi otomatis pada key sensitif (`password`, `secret`, `token`, `signature`) sebelum disimpan ke log.

**14. Mengapa di Railway sempat muncul error `Class "Redis" not found` dan bagaimana perbaikannya?**
> Paket Nixpacks `php83Extensions.redis` tidak otomatis mengaktifkan ekstensi C `phpredis` pada `php.ini` runtime. Solusinya adalah menginstal `predis/predis` (`composer.json`) dan mengatur `config/database.php` agar otomatis memakai `predis` bila `extension_loaded('redis')` bernilai `false`.

**15. Mengapa ukuran bundle awal tidak terbebani oleh library peta MapLibre GL?**
> Di `resources/js/pages/monitoring/index.tsx`, komponen `MonitoringMap` dimuat secara *lazy* menggunakan `React.lazy()` + `<Suspense>`, dan di `vite.config.js` konfigurasi `manualChunks` memisahkan `maplibre-gl` ke chunk tersendiri (`vendor-maplibre`). Hasilnya, halaman Landing, Katalog, dan Dashboard sama sekali tidak mengunduh kode peta.

**16. Bagaimana cara memastikan kode promo tidak disalahgunakan melebihi kuota saat banyak pelanggan memesan bersamaan?**
> Validasi dan penambahan `used_count` (`$voucher->increment('used_count')`) dijalankan di dalam blok transaksi terkunci `CreateReservation::handle()`, sedangkan endpoint `/catalog/promo/validate` hanya bersifat pratinjau (*read-only*) sebelum transaksi benar-benar dibuat.

**17. Bagaimana penanganan pengembalian dana (Refund) agar tidak disalahgunakan oleh satu orang staf?**
> Modul Billing menerapkan alur 2 tahap (*maker-checker*): pelanggan atau staf mengajukan refund (`POST /billing/payments/{payment}/refunds`), lalu hanya pengguna dengan izin `billing.refund.approve` (Finance Staff / Manager Cabang) yang dapat menyetujui atau menolak, dan di UI (`billing/show.tsx`) dilindungi dialog konfirmasi eksplisit sebelum eksekusi.

**18. Bagaimana strategi pengujian (testing) proyek ini menjamin perubahan baru tidak merusak fitur lama?**
> Proyek dilengkapi **166 automated tests (1.123 assertions)** di `tests/Feature/` menggunakan `RefreshDatabase` yang mencakup otorisasi RBAC & cabang, concurrency booking, webhook DOKU & refund, siklus rental Pickup–Return–Complete, sinkronisasi Maintenance–Fleet, Risk/Pricing/BI/DSS, hingga fitur baru (`PlatformEnhancementsTest`). Setiap rilis diverifikasi dengan `npm run build` dan `php artisan test` sebelum push ke `develop`/`main`.
