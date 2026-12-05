# Panduan Pengembangan Tim MOVARA

Dokumen ini menjadi acuan bersama tim pengembang MOVARA (Vehicle Rental Management System) agar seluruh modul dapat dibangun dan diintegrasikan dengan aman ke branch `develop`.

---

## 1. Setup Lokal Pertama Kali

1. Clone repository dan pindah ke branch `develop`:
   ```bash
   git clone https://github.com/anmulll/movara.git
   cd movara
   git switch develop
   ```
2. Install dependensi backend & frontend:
   ```bash
   composer install
   npm install
   ```
3. Siapkan file environment:
   ```bash
   cp .env.example .env      # Windows CMD: copy .env.example .env
   php artisan key:generate
   ```
4. Buat database `movara` di MySQL 8.4 lokal, lalu sesuaikan `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, dan `DB_PASSWORD` di `.env`.
5. Jalankan migration dan seeder dasar:
   ```bash
   php artisan migrate --seed
   ```
   *(Opsional, khusus lokal)* Untuk membuat data cabang contoh dan 7 akun demo per role (password: `password`):
   ```bash
   php artisan db:seed --class=DemoSeeder
   ```
6. Build aset frontend & pastikan seluruh test lulus:
   ```bash
   npm run build
   php artisan test
   ```
7. Jalankan server pengembangan:
   ```bash
   composer dev
   ```

> **Penting:** Jangan pernah commit `.env`, password, API key, private key, atau credential provider apa pun.

---

## 2. Alur Kerja Git & Aturan Pull Request

- **`main`**: Branch stabil/production. Tidak boleh menerima commit langsung.
- **`develop`**: Branch integrasi. Semua feature branch membuat Pull Request ke sini.
- **`feature/<nama>/<issue-id>-<slug>`**: Dibuat dari `develop` untuk satu issue/fitur.
- **`fix/<nama>/<issue-id>-<slug>`**: Untuk perbaikan bug non-production.
- **`hotfix/<issue-id>-<slug>`**: Perbaikan mendesak production; merge ke `main` dan `develop`.

### Langkah mulai & kirim pekerjaan
```bash
git switch develop
git pull --ff-only origin develop
git switch -c feature/<nama>/<issue-id>-<slug>

# kerjakan perubahan, jalankan `php artisan test`
git add .
git commit -m "feat(<module>): <ringkasan perubahan>"
git push -u origin feature/<nama>/<issue-id>-<slug>
# buka Pull Request dari feature branch ke develop
```

### Format commit
- `feat(<module>): <ringkasan fitur>`
- `fix(<module>): <ringkasan perbaikan>`
- `test(<module>): <ringkasan pengujian>`
- `docs(<module>): <ringkasan dokumentasi>`

### Aturan wajib PR
- Cantumkan PRD ID, ringkasan perubahan, daftar migration, hasil test, bukti UI (bila relevan), dan risiko integrasi.
- Minimal 1 anggota lain melakukan review; perubahan lintas modul wajib melibatkan owner modul terkait.
- **Jangan mengubah migration yang sudah merged ke `develop`.** Buat migration baru untuk perubahan skema berikutnya.

---

## 3. Pembagian Modul & Kepemilikan Tabel

Setiap modul berada di `app/Modules/<Modul>`. Satu tabel hanya memiliki satu owner utama; **jangan membuat ulang tabel milik modul lain**.

| Owner | Modul (`app/Modules/`) | Tabel Utama |
|---|---|---|
| **Anmul** | `Identity` (RBAC), `Branches` (scope), `Reservation`, `Pricing`, `Risk`, `Intelligence`, `Audit` | `users`, `branches`, `user_branch`, `roles`/`permissions`, `reservations`, `reservation_status_histories`, `reservation_changes`, `pricing_rule_sets`, `reservation_price_components`, `risk_*`, `dss_analysis_runs`, `audit_logs` |
| **Caca** | `Identity` (Customer) | `customers`, `customer_documents`, `membership_levels`, `customer_memberships`, `customer_reviews`, `media_attachments` *(usulan)* |
| **Yusuf** | `Fleet`, `Rental`, `Branches` (master) | `vehicle_categories`, `vehicles`, `vehicle_status_histories`, `rental_transactions`, `rental_inspections`, `rental_damage_reports`, `rental_charges` |
| **Gizalda** | `Billing` | `invoices`, `invoice_items`, `payments`, `payment_notifications`, `refunds` |
| **Shalom** | `Maintenance`, `Monitoring`, `Notification` | `maintenance_schedules`, `maintenance_work_orders`, `spare_parts`, `maintenance_spare_part_usages`, `gps_devices`, `vehicle_locations`, `geofences`, `geofence_events`, `maintenance_predictions`, `notifications`, `notification_deliveries` |

---

## 4. Kontrak & Layanan Bersama yang Harus Diikuti

1. **RBAC & Branch Scope**
   - Gunakan `App\Modules\Identity\Enums\RoleName` dan permission Spatie (`$user->can('...')` serta Laravel Policy), jangan membuat pengecekan role manual terpisah.
   - Model yang memiliki `branch_id` dapat memakai trait `App\Shared\Support\Concerns\ScopedByBranch` (`Model::visibleTo($user)`).
2. **Audit Log**
   - Catat perubahan penting (verifikasi pembayaran, perubahan status kendaraan, approval refund, update maintenance, perubahan role) melalui `App\Modules\Audit\Services\AuditLogger::record(...)`.
   - Jangan mencatat password, token, secret DOKU, atau nomor identitas/SIM mentah ke log.
3. **Kontrak Lintas Modul (`app/Shared/Support/Contracts/`)**
   - `CustomerEligibility`: diimplementasikan oleh modul **Customer (Caca)**.
   - `VehicleEligibility`: diimplementasikan oleh modul **Fleet/Maintenance (Yusuf & Shalom)**.
   - `RiskSignals`: diimplementasikan dari data **Customer, Rental, dan Billing**.
   - Selama modul rekan belum terintegrasi, `AppServiceProvider` masih mengikat implementasi placeholder (`Unintegrated*`). Wajib diganti sebelum integrasi final/production.
4. **Foreign Key yang Tertunda**
   - `reservations.customer_id`, `reservations.vehicle_id`, dan `risk_assessments.customer_id` belum memakai constraint FK karena tabel `customers` dan `vehicles` belum dibuat. Setelah tersedia, FK akan ditambahkan melalui migration baru.

---

## 5. Daftar Keputusan Terbuka

Seluruh hal yang masih `OPEN` atau menunggu persetujuan tim dicatat di [docs/decision-log.md](decision-log.md). Diskusikan di tim dan perbarui dokumen tersebut sebelum mengunci implementasi bisnis.
