# Decision Log

| ID | Keputusan / usulan | Status |
|----|--------------------|--------|
| D-01 | Tabel `media_attachments` dibuat dari ERD (domain Shared Media), tetapi owner modul belum ditetapkan. | OPEN - sepakati owner tim |
| D-02 | `audit_logs` ditambah kolom `module` dan `record_id` sesuai PR-015. | Diusulkan |
| D-03 | Formula Dynamic Pricing: PR-007 (dengan Risk Multiplier) vs BR-002 (ringkas). | OPEN |
| D-04 | Hak akses System Administrator dan approval Manager Cabang. | OPEN |
| D-05 | Provider GPS, mapping, notification, object storage. | OPEN |
| D-06 | Definisi formula KPI dashboard BI. | DISAHKAN (lihat D-22) |
| D-08 | FK `reservations.customer_id` -> customers dan `vehicle_id` -> vehicles belum dipasang (tabel milik Caca/Yusuf). Tambahkan lewat migration terpisah setelah tabel tersedia. | SELESAI (lihat D-25) |
| D-09 | Satuan durasi rental (hari/jam/blok 24 jam). Placeholder: `config/reservation.php` `duration_unit=day`. | OPEN |
| D-10 | Durasi hold menunggu pembayaran. Placeholder 30 menit (`hold_minutes`). | OPEN |
| D-11 | Policy pembatalan dan status CANCELLED/EXPIRED. Placeholder: batal hanya pada pending_payment/booked. | OPEN |
| D-12 | `Unintegrated*Eligibility` (allow-all) hanya placeholder kontrak ke modul Customer/Fleet. Wajib diganti implementasi nyata sebelum production (BR-003, BR-004, BR-005). | SELESAI (lihat D-25) |
| D-13 | Kepemilikan reservasi oleh customer sementara lewat `created_by` sampai ada kontrak user -> customer. | SELESAI (lihat D-25) |
| D-14 | Lokasi pickup = `branch_id`, return = `return_branch_id` (DERIVED; ERD hanya memuat `branches`). Perlu konfirmasi ERD bersama. | Diusulkan |
| D-15 | Uji concurrency sungguhan (dua koneksi MySQL) belum ada; `VehicleLock` memakai GET_LOCK sampai tabel vehicles tersedia (lalu SELECT FOR UPDATE). | SELESAI (lihat D-24) |
| D-16 | USULAN PM (belum disahkan tim): bobot risk 25/30/15/15/15 (Multiple Rental Pattern 23% di dokumen tugas membuat total 98%). Rule set risk bawaan non-aktif; aktivasi mensyaratkan total bobot = 100. | Diusulkan - perlu cek ke sumber |
| D-17 | USULAN PM: formula pricing PR-007 (perkalian), Risk Multiplier mati (=1.0), diskon dari subtotal, biaya tambahan setelah diskon, pembulatan ke rupiah ke atas. `formula_key=multiplicative_v1`. Semua rule set non-aktif sampai disahkan. | Diusulkan - mengubah D-03 |
| D-18 | Faktor risk butuh data modul lain (Rental, Customer, Billing). Provider placeholder mengembalikan data kosong; faktor tanpa data dicatat `available=false` dan tidak boleh dianggap risiko nol final. | SELESAI (lihat D-26, D-28) |
| D-19 | Pricing belum terhubung ke `CreateReservation` karena base price berasal dari tabel vehicles/categories (Yusuf). Integrasi dilakukan setelah tabel tersedia. | SELESAI (lihat D-25) |
| D-20 | Definisi formula KPI BI (Utilization Rate, Revenue Growth, Customer Retention, Maintenance Cost Ratio, Booking Completion Rate) masih USULAN di `BiDashboardService` sampai disahkan Owner/Finance (OD-10). | DISAHKAN (lihat D-22) |
| D-21 | `UnintegratedBiMetricsSource` mengembalikan metrik nol/kosong untuk modul Fleet, Rental, Billing, Customer, dan Maintenance sampai tabel rekan tersedia; UI menampilkan penanda data belum terhubung. | SELESAI (lihat D-26) |
| D-22 | **PENGESAHAN PM (5 Des 2026):** D-03/D-17 (`multiplicative_v1`, Risk Multiplier mati), D-16 (bobot risk 25/30/15/15/15 = 100%), D-20 (formula 5 KPI BI), dan D-04 (`pricing.manage-rules` & `risk.manage-rules` untuk Owner & Manager Cabang) **DISAHKAN**. Rule set `default v1` diaktifkan. | DISAHKAN |
| D-23 | **KEPUTUSAN INFRASTRUKTUR (OD-14, OD-15):** Object storage menggunakan antarmuka S3-compatible (`FILESYSTEM_DISK=s3`, rekomendasi Cloudflare R2 / MinIO); staging awal menggunakan subdomain Railway (`*.up.railway.app`) sampai custom domain didaftarkan. | DISAHKAN |
| D-24 | **PENGUJIAN CONCURRENCY MYSQL (D-15):** Perbaikan urutan `VehicleLock::transaction()` agar `GET_LOCK`/`RELEASE_LOCK` membungkus `DB::transaction()` (lock dilepas setelah COMMIT). Diuji dengan 2 proses paralel via `php artisan movara:test-concurrent-booking` pada MySQL 8.4: 1 berhasil, 1 ditolak. | SELESAI |
| D-25 | **INTEGRASI TAHAP 1 (6 Des 2026):** `CustomerEligibility` terhubung ke `CustomerEligibilityService` (Caca), `VehicleEligibility` ke `CompositeVehicleEligibility` (Fleet Yusuf + Maintenance Shalom), FK `customer_id` & `vehicle_id` terpasang, dan `CreateReservation` otomatis menjalankan Risk & Pricing Snapshot (`D-08`, `D-12`, `D-13`, `D-19` selesai). | SELESAI |
| D-26 | **INTEGRASI TAHAP 2 (6 Des 2026):** `DatabaseBiMetricsSource` terhubung ke tabel nyata `invoices`, `vehicles`, `customers`, dan `maintenance_work_orders` (`D-21`); `DatabaseRiskSignals` terhubung ke `reservations`, `customers`, `customer_documents`, dan `payments` (`D-18`; `late_return_history` & `damage_history` masih null menunggu modul Rental Yusuf 202). | SELESAI |
| D-27 | **PR-010 PREDICTIVE MAINTENANCE (6 Des 2026):** Menggunakan metode baseline rule-based transparan `rule_baseline_v1` (odometer, umur unit, frekuensi booking 90 hari, histori work order/corrective 180 hari, biaya & downtime 180 hari) sampai algoritma lanjutan/ML disepakati (Bagian 10 dokumen Shalom). | DISETUJUI |
| D-28 | **INTEGRASI FINAL (6 Des 2026):** `DatabaseRiskSignals` kini menghubungkan seluruh 5 faktor risiko (termasuk `late_return_history` & `damage_history` dari tabel Rental Yusuf), FK `invoices.customer_id` & `invoices.rental_id` terpasang, dan siklus End-to-End penuh (Booking ? DOKU ? Pickup ? Return ? Completed ? BI/Predictive) teruji. | SELESAI |
| D-29 | **STUDIO ADMIN UI & KELENGKAPAN HALAMAN (6 Des 2026):** Seluruh antarmuka MOVARA (sidebar terkelompok, topbar glassmorphic, `Ctrl+K`, 3 preset tema, halaman Welcome, 19 halaman modul existing, serta 10 halaman Fleet & Rental yang sebelumnya belum ada) diseragamkan dengan Studio Admin UI, dilengkapi `FullSystemDemoSeeder` untuk uji coba lokal menyeluruh. | SELESAI |
