# MOVARA — Final Demo Acceptance & Rehearsal Verification

Tanggal Verifikasi: 7 Desember 2026  
Acuan: `docs/demo/DEMO_READINESS_REPORT.md`, `docs/demo/DEMO_RUNBOOK.md`, `docs/demo/DEMO_DATA_MATRIX.md`  
Metode: Rehearsal end-to-end terisolasi menggunakan database uji sementara dengan `FullSystemDemoSeeder`, verifikasi full test suite (`php artisan test`), `npx tsc --noEmit`, `npm run build`, serta pemeriksaan non-destruktif terhadap `https://movara.namss.my.id`.

---

## Ringkasan Keputusan Penerimaan

**Status Akhir: `PASS WITH LIMITATIONS`**

Seluruh babak demonstrasi dalam `DEMO_RUNBOOK.md` dapat dijalankan secara berurutan tanpa error fatal atau kegagalan integrasi. Tiga temuan operasional non-blocking (status `MKS-0001` yang terisi `DEMO-ACTIVE`, skor `MKS-0001` `LOW 15/100` pada `FullSystemDemoSeeder`, serta perilaku `scheduleFromPrediction` yang menambahkan jadwal baru meski jadwal `due` sudah ada) dicatat secara eksplisit di bawah agar presenter tidak menemui kejutan saat presentasi.

---

## 1. Hasil Verifikasi Setiap Babak Demo

| Bagian | Babak / Ruang Lingkup | Status | Ringkasan Bukti Verifikasi |
|---|---|---|---|
| **A** | Dynamic Pricing (Owner, Scenario A vs B, Restore, Snapshot) | `PASS` | Scenario A = **Rp 997.500**, Scenario B = **Rp 1.246.875**, hanya 1 rule aktif setiap saat, restore `default v1` berhasil, `INV-DEMO-2026-001` tetap Rp 1.050.000. |
| **B** | Booking & Voucher (`MKS-0001`, `DEMO-ACTIVE`, Silver + `MOVARA10`) | `PASS WITH LIMITATIONS` | Booking 3 hari non-overlap (`+20 hari`) berhasil dengan nominal **Rp 897.750** konsisten antara `reservations` & `invoices`. Presenter wajib memilih tanggal di luar periode `DEMO-ACTIVE` & `MVR-DEMO-001` (`+10 hari` ke depan). |
| **C** | Predictive Maintenance (`MKS-0001` vs `MKS-0004`, Duplikasi Jadwal) | `PASS WITH LIMITATIONS` | `MKS-0004` = **HIGH 70/100** (5 faktor tepat). Pada `FullSystemDemoSeeder`, `MKS-0001` = **LOW 15/100** (bukan `0/100`, karena ada `WO-DEMO-002` 15 hari lalu). Tombol *Jadwalkan Servis* membuat jadwal baru (`Servis Prediktif (HIGH)`) meski jadwal `due` sudah ada. |
| **D** | Risk Management (`MVR-DEMO-003`) | `PASS` | Skor **68/100**, level **HIGH**, status `pending_review`, 5 `RiskAssessmentFactor` lengkap, total bobot **100%**, manual review siap dibuka tanpa mengubah data demo. |
| **E** | Integrasi Operasional (Pickup e-BAST, Maintenance Block, GPS, BI/DSS) | `PASS WITH LIMITATIONS` | `DEMO-PICKUP` (`MKS-0002`) sukses dengan e-BAST; `MKS-0003` (`maintenance`) ditolak saat booking; GPS simulasi aktif (3 device, 1 geofence, 1 event `exited`); BI & 3 skenario DSS valid. |
| **F** | Automated Testing, TypeScript & Build | `PASS` | Full suite: **170 passed (1.169 assertions), 0 failed, 0 skipped**; `tsc --noEmit`: **0 error**; `npm run build`: **sukses (`7.30s`)**. |
| **G** | Verifikasi Lingkungan (`https://movara.namss.my.id`) | `PASS WITH LIMITATIONS` | `GET /up` = **HTTP 200 OK**. Branch `main` dideploy sebagai environment **production** (`docs/deployment.md`), sehingga **demo mutatif tidak boleh menjalankan seeder atau mengubah data produksi**; gunakan staging/lokal terisolasi untuk demo mutatif penuh. |

---

## 2. Detail Hasil Perhitungan Dynamic Pricing (Bagian A)

Parameter uji: `base_price = Rp 350.000/hari`, `days = 3`, `membership = Silver (5%)`, `additional_charges = 0`, `risk_multiplier_enabled = false`.

| Langkah | Rule Set Aktif | Jumlah Rule Aktif | Demand Multiplier | Subtotal | Diskon Member (5%) | Total Akhir |
|---|---|---|---|---|---|---|
| Awal (Scenario A) | `default v1` | `1` | `1.0000` | Rp 1.050.000,00 | - Rp 52.500,00 | **Rp 997.500,00** |
| Switch (Scenario B) | `demo_high_demand v1` | `1` | `1.2500` | Rp 1.312.500,00 | - Rp 65.625,00 | **Rp 1.246.875,00** |
| Restore | `default v1` | `1` | `1.0000` | Rp 1.050.000,00 | - Rp 52.500,00 | **Rp 997.500,00** |

- Selisih Scenario B vs Scenario A: **+Rp 249.375,00** (+25%).
- Integritas invoice lama (`INV-DEMO-2026-001`): tetap **Rp 1.050.000,00** sebelum dan sesudah perpindahan rule set.

---

## 3. Detail Hasil Booking & Voucher (Bagian B)

- Status awal `MKS-0001` (Toyota Avanza) pada `FullSystemDemoSeeder`: `rented` karena memiliki rental aktif `DEMO-ACTIVE` (`H-1` s/d `H+2`) serta reservasi `MVR-DEMO-001` (`H+0` s/d `H+3`).
- Pengujian booking 3 hari pada tanggal non-overlap (`H+20` s/d `H+23`) dengan akun `customer@movara.test` (Silver 5%) dan voucher `MOVARA10` (10%, min 2 hari):
  - **Harga Dasar Rental (3 × Rp 350.000):** `Rp 1.050.000,00`
  - **Diskon Membership Silver (5%):** `- Rp 52.500,00` *(subtotal pasca-member: Rp 997.500,00)*
  - **Voucher Promo `MOVARA10` (10% dari Rp 997.500):** `- Rp 99.750,00`
  - **Total Diskon (`invoices.discount_total`):** `Rp 152.250,00`
  - **Nominal Akhir (`reservations.quoted_total` & `invoices.total_amount`):** **`Rp 897.750,00`**
- Konsistensi `reservations.quoted_total === invoices.total_amount`: **KONSISTEN (`897750.00 === 897750.00`)**.

---

## 4. Detail Hasil Predictive Maintenance (Bagian C)

Evaluasi nyata menggunakan `PredictiveMaintenanceService::evaluateVehicle()` (`model_version = rule_baseline_v1`):

- **Vehicle A (`MKS-0001` Toyota Avanza, 15.200 km, 2023):**
  - Hasil aktual pada `FullSystemDemoSeeder`: **`LOW` — Skor `15 / 100`** (1 faktor: `recent_maintenance +15` karena `FullSystemDemoSeeder` menyertakan 1 histori servis rutin `WO-DEMO-002` 15 hari lalu).
  - *(Catatan: Pada fixture bersih tanpa `WO-DEMO-002`, skor `MKS-0001` adalah `LOW 0/100` sebagaimana teruji di `DemoReadinessAuditTest`.)*
- **Vehicle B (`MKS-0004` Mitsubishi Xpander, 61.000 km, 2021):**
  - Hasil aktual: **`HIGH` — Skor `70 / 100`** dengan **5 triggered factors**:
    1. `moderate_odometer`: **+15** (`61.000 km >= 50.000 km`)
    2. `vehicle_age_moderate`: **+10** (`5 tahun >= 4 tahun`)
    3. `moderate_usage_frequency`: **+10** (`6 booking dalam 90 hari >= 5`)
    4. `frequent_maintenance`: **+25** (`2 work order corrective dalam 180 hari`)
    5. `high_cost_or_downtime`: **+10** (`biaya Rp 3.200.000 >= Rp 3 jt`, `downtime 660 menit >= 600 menit`)
- **Pemeriksaan Duplikasi Jadwal (`MKS-0004`):**
  - Sebelum evaluasi, `MKS-0004` sudah memiliki 1 `MaintenanceSchedule` (`Servis Berkala 60.000 km`, status `due`).
  - Memanggil `scheduleFromPrediction()` **menambahkan jadwal kedua** bertipe `Servis Prediktif (HIGH)` (total menjadi 2 jadwal).
  - **Rekomendasi saat demo:** Jangan menekan tombol *Jadwalkan Servis* berulang kali pada `MKS-0004` bila jadwal sudah dibuat; cukup tunjukkan status jadwal `due` yang tersedia atau klik sekali lalu jelaskan bahwa sistem otomatis menautkan `followed_up_schedule_id`.
- Integritas histori Work Order: jumlah Work Order tidak berubah secara tidak sengaja selama evaluasi & penjadwalan.

---

## 5. Detail Hasil Risk Assessment (Bagian D)

Pemeriksaan data `MVR-DEMO-003` (`Demo Customer`):
- **Score:** `68 / 100`
- **Risk Level:** `HIGH`
- **Action:** `manual_review`
- **Status:** `pending_review` (siap dibuka di menu Manual Review tanpa mengubah data)
- **Kelima `RiskAssessmentFactor` (Total Bobot = `100%`):**
  1. `multiple_rental_pattern`: bobot `25%`, skor normalisasi `80`, skor berbobot `20.00`
  2. `identity_inconsistency`: bobot `30%`, skor normalisasi `70`, skor berbobot `21.00`
  3. `late_return_history`: bobot `15%`, skor normalisasi `60`, skor berbobot `9.00`
  4. `damage_history`: bobot `15%`, skor normalisasi `50`, skor berbobot `7.50`
  5. `suspicious_payment`: bobot `15%`, skor normalisasi `70`, skor berbobot `10.50`

---

## 6. Detail Hasil Integrasi Operasional, BI & DSS (Bagian E)

- **Pickup & e-BAST (`DEMO-PICKUP` — `MKS-0002` Fortuner):** Berhasil diproses dengan tanda tangan digital e-BAST; status `MKS-0002` otomatis berubah `available` → `rented`.
- **Blokir Maintenance ↔ Fleet (`MKS-0003` Brio):** Status `maintenance` (memiliki WO aktif `WO-DEMO-2026-001` / `WO-DEMO-001`). Percobaan reservasi ditolak otomatis dengan pesan *"Kendaraan tidak tersedia pada periode yang diminta."*
- **GPS & Geofence (Mode Simulasi):** `3` GPS devices, `3` lokasi kendaraan, `1` geofence aktif (`Area Operasional Makassar`), `1` geofence event (`exited` pada `GWA-0001`).
- **Business Intelligence (Owner — 30 hari terakhir):** `scope = full`, `data_available = true`, total pendapatan `Rp 3.750.000`, total armada `6` unit, utilisasi `33,33%`, total biaya maintenance `Rp 2.180.000`.
- **Decision Support System (3 Skenario):**
  - `vehicle_acquisition`: `sufficient_data = true` (1 rekomendasi aktif)
  - `fleet_retirement`: `sufficient_data = true` (0 kandidat pensiun karena tidak ada unit >= 3 WO dalam jendela 30 hari)
  - `branch_performance`: `sufficient_data = true` (perbandingan cabang Makassar & Gowa tersedia)

---

## 7. Hasil Automated Testing & Build Final (Bagian F)

| Pemeriksaan | Perintah | Hasil Eksplisit |
|---|---|---|
| Full Laravel Test Suite | `php artisan test` | **PASS** — **170 passed**, **1.169 assertions**, **0 failed**, **0 skipped** (`38.68s`) |
| TypeScript Check | `npx tsc --noEmit` | **PASS** — **0 errors** (`exit code 0`) |
| Production Frontend Build | `npm run build` | **PASS** — Vite 6.1.1 berhasil (`7.30s`, `exit code 0`) |

### Rekonsiliasi Angka Perbaikan TypeScript
Pada ringkasan sebelumnya disebutkan "5 error TypeScript" di luar bug `profile.tsx`, sedangkan di `DEMO_READINESS_REPORT.md` disebutkan "6 error TypeScript". Rekonsiliasi pastinya adalah:
- **Total 6 file frontend** yang memiliki diagnostik TypeScript (`7` pesan diagnostik `tsc` sebelum perbaikan):
  1. `resources/js/pages/customer/profile.tsx` — 2 diagnostik `TS2339` (`d.status` → `d.verification_status`, sekaligus memperbaiki bug runtime).
  2. `resources/js/pages/auth/login.tsx` — 1 diagnostik `TS2344`.
  3. `resources/js/pages/auth/register.tsx` — 1 diagnostik `TS2344`.
  4. `resources/js/pages/auth/reset-password.tsx` — 1 diagnostik `TS2344`.
  5. `resources/js/pages/fleet/categories/index.tsx` — 1 diagnostik `TS2769`.
  6. `resources/js/pages/fleet/vehicles/show.tsx` — 1 diagnostik `TS2339`.
- Setelah perbaikan, `npx tsc --noEmit` menghasilkan **0 errors**.

---

## 8. Masalah & Keterbatasan yang Masih Tersisa

1. **Lingkungan `https://movara.namss.my.id` (`PASS WITH LIMITATIONS`):** Terverifikasi aktif (`GET /up` = HTTP `200 OK`), namun dideploy dari branch `main` (production) di mana seeder demo dilarang berjalan. **Rekomendasi:** Gunakan instance lokal (`APP_ENV=local`) atau staging Railway terisolasi (`APP_ENV=staging`) untuk melakukan aksi mutatif (booking baru, pickup e-BAST, switch pricing rule, penjadwalan prediktif).
2. **Duplikasi Jadwal pada `scheduleFromPrediction()`:** Belum ada pengecekan duplikasi jika kendaraan sudah memiliki `MaintenanceSchedule` aktif/due. Aman untuk demo selama presenter tidak menekan tombol berulang kali.
3. **Overlap Seeder Lokal (`DemoSeeder` vs `FullSystemDemoSeeder`):** Menjalankan `FullSystemDemoSeeder` memanggil `OperationalDemoSeeder` dan menambahkan data `WO-DEMO-001` + `WO-DEMO-002` di samping `WO-DEMO-2026-001` + `WO-DEMO-2026-002`, sehingga `MKS-0001` mendapat skor `LOW 15/100` (bukan `0/100`). Tidak mengganggu alur demo karena kontras `LOW (15)` vs `HIGH (70)` tetap sangat jelas.
4. **Ketergantungan Eksternal (`EXTERNAL CONFIGURATION REQUIRED`):** DOKU live merchant, hardware GPS fisik, dan gateway Email/WhatsApp otomatis tetap berada di luar lingkup demo lokal/sandbox.

---

## 9. Checklist Final Sebelum Presentasi

- [ ] Pastikan lingkungan demo yang dipakai adalah **lokal (`APP_ENV=local`)** atau **staging terisolasi**, bukan database produksi aktual.
- [ ] Jika demo lokal: nyalakan service **MySQL 8.4**, pastikan `php artisan migrate` dan `php artisan db:seed --class=FullSystemDemoSeeder` sudah dijalankan, lalu jalankan `php artisan serve`.
- [ ] Buka **2 jendela browser**: Window 1 untuk Welcome & Customer (`customer@movara.test`), Window 2 (Incognito) untuk Staff & Manajemen (`owner@movara.test`, `finance@movara.test`, `admin@movara.test`, `teknisi@movara.test`, `sysadmin@movara.test`).
- [ ] Saat demo Booking `MKS-0001` + `MOVARA10`, pilih tanggal mulai **minimal +10 hari ke depan** (durasi 3 hari) agar tidak bentrok dengan `DEMO-ACTIVE` / `MVR-DEMO-001` dan menghasilkan angka pasti **Rp 897.750**.
- [ ] Saat demo Dynamic Pricing, pastikan mengembalikan **`default v1`** sebagai rule aktif setelah mendemonstrasikan **`demo_high_demand v1`**.
- [ ] Saat demo Predictive Maintenance, soroti kontras **`MKS-0001` (`LOW 15/100`)** vs **`MKS-0004` (`HIGH 70/100`, 5 triggered factors)**, dan hindari menekan tombol *Jadwalkan Servis* berulang kali.
- [ ] Siapkan jawaban ringkas untuk 3 keterbatasan eksternal (DOKU sandbox vs live, GPS simulasi vs hardware, Predictive rule-based `rule_baseline_v1` vs ML).
