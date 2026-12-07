# MOVARA — Demo Readiness Report

Tanggal Audit: 7 Desember 2026  
Arsitektur: Modular Monolith (Laravel 12 · React 19 + TypeScript · Inertia.js · MySQL 8.4 · Redis · MapLibre · DOKU Checkout)  
Ruang Lingkup: Audit codebase penuh (13 modul domain, 51 migrasi database, 170 automated tests, TypeScript check, Vite production build)

---

## 1. Ringkasan Kondisi Aplikasi

**Status Keseluruhan: `READY WITH LIMITATIONS` (Siap Demonstrasi Akademik)**

Seluruh alur bisnis inti MOVARA dari sisi Customer hingga Owner dan System Administrator terverifikasi berjalan dengan konsisten, bebas dari *critical blocker*, lulus **170 automated tests** (`166` test existing + `4` test baru pada `DemoReadinessAuditTest`), lulus **TypeScript strict check (`npx tsc --noEmit` — 0 error)**, dan lulus **Vite production build (`npm run build`)**.

Keterbatasan yang bersifat eksternal (DOKU live merchant, perangkat hardware GPS aktual, gateway Email/WhatsApp eksternal) telah terdokumentasi secara transparan tanpa simulasi pembayaran palsu.

---

## 2. Matriks Status Modul & Fitur

| Modul / Kode | Fitur Utama | Status | Bukti & Catatan Pemeriksaan |
|---|---|---|---|
| **PR-001** Customer Management | Registrasi (auto-Customer), Login, Profil terenkripsi, Verifikasi KTP/SIM, Membership, Status Akun, Ulasan | `READY` | `CustomerManagementTest`, `RegistrationTest` lulus; bug cek status dokumen `rejected` di `profile.tsx` telah diperbaiki. |
| **PR-002** Fleet Management | CRUD Kendaraan, Kategori, Status & Histori, Fleet Timeline Gantt | `READY` | `VehicleManagementTest`, `VehicleStatusTest`, `PlatformEnhancementsTest` lulus. |
| **PR-003** Catalog & Reservation | Katalog, Detail, Kalender Ketersediaan Visual, Compare Unit (maks 3), Anti Double Booking (`VehicleLock`), Cancel & Reschedule | `READY` | `ReservationTest`, `CoreModuleIntegrationTest` lulus; concurrency lock teruji. |
| **PR-004** Rental Operations | Pickup, Inspeksi, Odometer, BBM, Foto, Tanda Tangan Digital e-BAST, Return, Laporan Kerusakan, Biaya Tambahan, Penyelesaian | `READY` | `PickupTest`, `ReturnAndCompleteTest`, `RentalHttpTest`, `RentalAuthorizationTest` lulus. |
| **PR-005** Billing & Payment | Invoice, Rincian Harga + Diskon Voucher, DOKU Checkout, Webhook HMAC-SHA256 Idempotent, Rekonsiliasi, Refund 2 Tahap, Export CSV | `READY WITH LIMITATIONS` | `PaymentCheckoutTest`, `DokuWebhookAndRefundTest` lulus; browser return URL tidak pernah mengubah status menjadi `PAID`. Checkout sandbox siap jika kredensial aktif; transaksi live memerlukan kredensial produksi DOKU (`EXTERNAL CONFIGURATION REQUIRED`). |
| **PR-006** Maintenance Management | Jadwal Preventive, Work Order, Sparepart, Biaya & Downtime, Auto-sync status kendaraan ↔ Fleet (`SyncVehicleStatusFromMaintenance`) | `READY` | `MaintenanceTest`, `VehicleMaintenanceSyncTest`, `DemoReadinessAuditTest` lulus; kendaraan maintenance ditolak otomatis oleh `CompositeVehicleEligibility`. |
| **PR-007** Dynamic Pricing & Promo | Rule Set `multiplicative_v1`, Demand/Season Multiplier, Membership Discount, Additional Charges, Risk Multiplier nonaktif (D-22), Voucher (`MOVARA10`, `HEMAT50K`), Price Snapshot immutable | `READY` | `PricingTest`, `DemoReadinessAuditTest` lulus; perbaikan atomik pada `PricingRuleService::approve()` memastikan perpindahan Scenario A ↔ Scenario B dua arah berjalan deterministik. |
| **PR-008** GPS Monitoring & Geofence | Manajemen Device GPS, Peta MapLibre, Location History, Geofence Polygon, Geofence Events (`entered`/`exited`), Mode Simulasi | `READY WITH LIMITATIONS` | `MonitoringTest` lulus; peta & simulasi berjalan normal. Koneksi perangkat GPS fisik belum ditetapkan (`EXTERNAL CONFIGURATION REQUIRED`). |
| **PR-009** Risk & Fraud Management | Rule Set aktif (5 faktor, total bobot tepat 100%), Skor 0–100, Penandaan `available=false` untuk faktor tanpa histori, Klasifikasi LOW/MEDIUM/HIGH/CRITICAL, Manual Review, Auto `on_hold` untuk CRITICAL | `READY` | `RiskTest`, `BiAndRiskIntegrationTest` lulus; data demo dilengkapi 5 `RiskAssessmentFactor` yang dapat ditelusuri. |
| **PR-010** Predictive Maintenance | Evaluasi `rule_baseline_v1` (Odometer, Umur, Frekuensi Booking 90h, Histori WO 180h, Biaya/Downtime 180h), Skor 0–100, Triggered Factors, Konversi Prediksi → Maintenance Schedule | `READY WITH LIMITATIONS` | `PredictiveMaintenanceTest`, `DemoReadinessAuditTest` lulus; menggunakan pendekatan deterministik berbasis aturan (`rule_baseline_v1`), bukan Machine Learning (D-27). |
| **PR-011 & PR-012** BI & DSS | Dashboard BI (5 KPI resmi: Revenue Growth, Utilization Rate, Customer Retention, Maintenance Cost Ratio, Booking Completion Rate), Export CSV, DSS 3 skenario (`vehicle_acquisition`, `fleet_retirement`, `branch_performance`) | `READY` | `BiDssTest`, `BiAndRiskIntegrationTest`, `DemoReadinessAuditTest` lulus. |
| **Pendukung** RBAC, Audit, Notifikasi | 7 Role RBAC, Branch Scoping, Audit Log + Redaksi data sensitif + Export CSV, Notifikasi In-App | `READY WITH LIMITATIONS` | `RolePermissionTest`, `AuditLogTest`, `NotificationManagementTest`, `FullRoleSmokeTest` lulus. Kanal notifikasi Email & WhatsApp otomatis belum dikonfigurasi (`EXTERNAL CONFIGURATION REQUIRED`). |

---

## 3. Temuan Audit & Perbaikan yang Dilakukan

### A. Bug & Blocker yang Ditemukan dan Diperbaiki

| Kategori | File | Masalah yang Ditemukan | Perbaikan yang Dilakukan |
|---|---|---|---|
| **MAJOR ISSUE** | `app/Modules/Pricing/Services/PricingRuleService.php` | Method `approve()` mengaktifkan rule set baru tanpa menonaktifkan rule set aktif lain; karena `active()` mengurutkan `orderByDesc('version')`, aktivasi rule set v1 baru (`demo_high_demand`) atau kembali ke `default v1` tidak berpindah dengan benar. | Membungkus `approve()` dalam `DB::transaction()` dan menonaktifkan rule set aktif lain sebelum mengaktifkan target rule set. Terverifikasi oleh `DemoReadinessAuditTest`. |
| **MAJOR ISSUE** | `resources/js/pages/customer/profile.tsx` | Pengecekan kelengkapan dokumen (`hasKtp`, `hasSim`) membaca `d.status` padahal properti aktual adalah `d.verification_status`, sehingga dokumen yang ditolak (`rejected`) tetap dianggap valid di UI. | Mengubah `d.status` menjadi `d.verification_status`. |
| **MAJOR ISSUE** | `database/seeders/OperationalDemoSeeder.php` & `FullSystemDemoSeeder.php` | (1) `FullSystemDemoSeeder` menulis `MaintenancePrediction` sintetis yang tidak cocok dengan output `rule_baseline_v1`; (2) `RiskAssessment` demo tidak memiliki baris `RiskAssessmentFactor`; (3) belum ada draft rule set Scenario B (`1.25x`). | Menambahkan histori booking & WO nyata pada `MKS-0004` sehingga `evaluateVehicle()` menghasilkan `HIGH (70/100)` secara autentik; mengganti prediksi sintetis dengan pemanggilan `PredictiveMaintenanceService::evaluateVehicle()`; melengkapi 5 faktor risiko demo; menambahkan draft rule set `demo_high_demand v1 (1.25x)`. |
| **MINOR ISSUE** | `resources/js/pages/auth/{login,register,reset-password}.tsx`, `fleet/categories/index.tsx`, `fleet/vehicles/show.tsx` | 6 error TypeScript (`interface` vs `FormDataType`, literal `true` pada `is_active`, dan properti opsional `category.code`). | Diperbaiki sehingga `npx tsc --noEmit` menghasilkan **0 error**. |

### B. Catatan Seeder Kanonis
- **Seeder Produksi/Dasar:** `RolePermissionSeeder`, `PricingRiskDraftSeeder`, `MembershipLevelSeeder` (aman dijalankan di semua lingkungan).
- **Seeder Demo Kanonis (Lokal/Staging):** `FullSystemDemoSeeder` (memanggil `DemoSeeder` → `FleetDemoSeeder` + `OperationalDemoSeeder`, serta `RentalDemoSeeder`, plus data GPS, Membership, dan evaluasi Predictive Maintenance nyata). Seluruh seeder demo memiliki proteksi `if (app()->isProduction()) return;` dan bersifat idempoten.

### C. Ketergantungan Eksternal (`EXTERNAL CONFIGURATION REQUIRED`)
1. **DOKU Checkout Live:** Kredensial sandbox lokal terdeteksi terkonfigurasi (`https://api-sandbox.doku.com`), namun pembayaran uang nyata memerlukan kredensial merchant produksi DOKU.
2. **Perangkat GPS Aktual:** Peta MapLibre, histori lokasi, dan geofence berjalan pada mode simulasi (`is_simulated = true`) hingga vendor GPS fisik ditetapkan.
3. **Gateway Email & WhatsApp Otomatis:** Notifikasi in-app berjalan penuh; pengiriman otomatis via SMTP/WhatsApp API memerlukan konfigurasi layanan eksternal (tautan konsultasi WhatsApp CS di UI sudah aktif via `VITE_MOVARA_WHATSAPP_NUMBER`).
4. **Database MySQL Lokal:** Pada mesin pengujian ini, service MySQL lokal (`127.0.0.1:3306`) terdeteksi dalam keadaan berhenti saat audit; pastikan service MySQL dijalankan sebelum memulai demo lokal (atau gunakan lingkungan staging/live Railway `https://movara.namss.my.id`).

---

## 4. Hasil Pengujian Otomatis & Build

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| Full Laravel Test Suite (Baseline) | `php artisan test` | **PASS** — 166 passed (1,125 assertions) |
| Demo Readiness & Core Module Tests | `php artisan test tests/Feature/Integration/DemoReadinessAuditTest.php tests/Feature/Pricing/PricingTest.php tests/Feature/Maintenance/PredictiveMaintenanceTest.php tests/Feature/Risk/RiskTest.php tests/Feature/Fleet/VehicleMaintenanceSyncTest.php` | **PASS** — 28 passed (153 assertions) |
| TypeScript Type Check | `npx tsc --noEmit` | **PASS** — 0 errors |
| Production Frontend Build | `npm run build` | **PASS** — Vite 6.1.1 sukses tanpa error |

---

## 5. Daftar File yang Diubah Selama Audit

1. `app/Modules/Pricing/Services/PricingRuleService.php` — Aktivasi rule set eksklusif secara atomik.
2. `database/seeders/OperationalDemoSeeder.php` — Draft rule set Scenario B (`demo_high_demand v1`), 5 faktor `RiskAssessment`, dan histori nyata Vehicle B (`MKS-0004`).
3. `database/seeders/FullSystemDemoSeeder.php` — Mengganti prediksi sintetis dengan evaluasi nyata `PredictiveMaintenanceService`.
4. `resources/js/pages/customer/profile.tsx` — Perbaikan bug `verification_status`.
5. `resources/js/pages/auth/login.tsx`, `register.tsx`, `reset-password.tsx`, `fleet/categories/index.tsx`, `fleet/vehicles/show.tsx` — Perbaikan 5 error TypeScript.
6. `tests/Feature/Integration/DemoReadinessAuditTest.php` — Test integrasi khusus seluruh skenario demo.
7. `docs/demo/DEMO_READINESS_REPORT.md`, `DEMO_RUNBOOK.md`, `DEMO_DATA_MATRIX.md` — Dokumentasi kesiapan demo.
