# MOVARA — Demo Data Matrix

Dokumen ini mendokumentasikan matriks data demo kanonis MOVARA yang dibuat oleh `FullSystemDemoSeeder` (memanggil `DemoSeeder` → `FleetDemoSeeder` + `OperationalDemoSeeder`, dan `RentalDemoSeeder`) untuk lingkungan **lokal/staging**.

> **Catatan:** Seluruh seeder demo bersifat idempoten dan otomatis ditolak pada `APP_ENV=production`. Dokumen ini tidak mencantumkan kata sandi maupun kredensial rahasia.

---

## 1. Cabang Operasional (`branches`)

| Kode | Nama Cabang | Alamat | Status |
|---|---|---|---|
| `MKS` | Cabang Makassar | Makassar | Aktif |
| `GWA` | Cabang Gowa | Gowa | Aktif |

---

## 2. Daftar Kendaraan Demo (`vehicles` & `vehicle_categories`)

Tarif dasar kategori: `CITY` (Rp 250.000/hari), `MPV` (Rp 350.000/hari), `SUV` (Rp 550.000/hari).

| Kode Unit | Plat Nomor | Kendaraan | Tahun | Kategori | Cabang | Odometer (km) | Status | Kondisi | Peran dalam Skenario Demo |
|---|---|---|---|---|---|---|---|---|---|
| `MKS-0001` | `DD1234AB` | Toyota Avanza | 2023 | MPV | Makassar | 15.200 | Available / Rented (`DEMO-ACTIVE`) | Good | **Vehicle A Predictive Maintenance (`LOW`, 0/100)** & contoh rental aktif/selesai |
| `MKS-0002` | `DD5678CD` | Toyota Fortuner | 2022 | SUV | Makassar | 40.150 | Available | Good | Reservasi `DEMO-PICKUP` siap serah terima e-BAST |
| `MKS-0003` | `DD1111EE` | Honda Brio | 2024 | CITY | Makassar | 5.300 | **Maintenance** | Good | Terblokir oleh `WO-DEMO-2026-001` (uji integrasi Maintenance ↔ Fleet) |
| `MKS-0004` | `DD2222FG` | Mitsubishi Xpander | 2021 | MPV | Makassar | 61.000 | Available | Minor Damage | **Vehicle B Predictive Maintenance (`HIGH`, 70/100)** dengan 5 booking 90h & 2 corrective WO |
| `GWA-0001` | `DD3333HI` | Daihatsu Xenia | 2022 | MPV | Gowa | 28.400 | Available | Good | Isolasi cabang Gowa, reservasi `MVR-DEMO-003`, & event GPS `exited` geofence |
| `GWA-0002` | `DD4444JK` | Suzuki Ignis | 2020 | CITY | Gowa | 72.000 | Lost | Good | Contoh status non-operasional (ditolak di katalog pemesanan) |

---

## 3. Profil Pelanggan & Membership (`customers`, `customer_memberships`)

| Nama | Email | Status Verifikasi | Status Akun | Membership | Peran Demo |
|---|---|---|---|---|---|
| Demo Customer | `customer@movara.test` | Verified | Active | **Silver (5%)** | Akun utama demo booking, compare, invoice, & simulasi diskon member |
| Budi Santoso | `budi@movara.test` | Verified | Active | Reguler (0%) | Histori rental selesai (`RNT-DEMO-DONE`) & transaksi `DEMO-HOLD` |
| Sari Dewi | `sari@movara.test` | Pending | Active | Reguler (0%) | Contoh pelanggan yang menunggu verifikasi dokumen oleh Admin |

---

## 4. Konfigurasi Dynamic Pricing & Voucher (`pricing_rule_sets`, `promo_vouchers`)

### Pricing Rule Sets (`formula_key = multiplicative_v1`, `risk_multiplier_enabled = false`)

| Kode Rule Set | Versi | Status Awal | Demand Multiplier | Season Multipliers | Contoh Hitung (Avanza Rp 350.000 × 3 hari, Silver 5%) |
|---|---|---|---|---|---|
| `default` | v1 | **Aktif** | `1.0000` | Kosong (netral) | Subtotal Rp 1.050.000 − Diskon Rp 52.500 = **Rp 997.500** (**Scenario A**) |
| `demo_high_demand` | v1 | Draft (Nonaktif) | `1.2500` | Kosong (netral) | Subtotal Rp 1.312.500 − Diskon Rp 65.625 = **Rp 1.246.875** (**Scenario B**) |

### Promo Vouchers (`promo_vouchers`)

| Kode Voucher | Tipe | Nilai | Minimal Hari | Maksimal Potongan | Kuota | Status |
|---|---|---|---|---|---|---|
| `MOVARA10` | `percent` | 10% | 2 hari | Rp 200.000 | 100 | Aktif (berlaku 3 bulan ke depan) |
| `HEMAT50K` | `fixed` | Rp 50.000 | 1 hari | — | 50 | Aktif (berlaku 3 bulan ke depan) |

---

## 5. Konfigurasi Risk & Fraud (`risk_rule_sets`, `risk_assessments`)

### Risk Rule Set Aktif (`default v1`, Total Bobot = 100%)

| Kode Faktor | Bobot | Sumber Sinyal Nyata (`DatabaseRiskSignals`) |
|---|---|---|
| `multiple_rental_pattern` | 25% | Jumlah reservasi aktif dalam 7 hari terakhir |
| `identity_inconsistency` | 30% | Status akun, status verifikasi pelanggan, & dokumen ditolak |
| `late_return_history` | 15% | Riwayat pengembalian terlambat di `rental_transactions` |
| `damage_history` | 15% | Laporan kerusakan minor/major di `rental_damage_reports` |
| `suspicious_payment` | 15% | Jumlah percobaan pembayaran `failed` dalam 30 hari terakhir |

Ambang Klasifikasi: `LOW` (0–30 → `proceed`), `MEDIUM` (31–60 → `additional_verification`), `HIGH` (61–80 → `manual_review`), `CRITICAL` (81–100 → `transaction_hold`).

### Risk Assessment Demo
- Reservasi `MVR-DEMO-003` (`Demo Customer`): Skor **68/100**, Level **`HIGH`**, Aksi `manual_review`, Status `pending_review`, dilengkapi **5 `RiskAssessmentFactor`** yang seluruhnya `available = true` dengan total bobot 100%.

---

## 6. Skenario Predictive Maintenance (`rule_baseline_v1`)

| Profil | Kendaraan | Odometer | Umur | Booking 90 Hari | WO 180 Hari (Corrective) | Biaya 180 Hari | Skor Aktual | Risiko | Triggered Factors |
|---|---|---|---|---|---|---|---|---|---|
| **Vehicle A (Baik)** | `MKS-0001` Toyota Avanza | 15.200 km | 3 thn | < 5 | 0 | Rp 0 | **0 / 100** | `LOW` | 0 faktor (kondisi normal) |
| **Vehicle B (Perhatian)** | `MKS-0004` Mitsubishi Xpander | 61.000 km | 5 thn | 5 (`MVR-HIST-XP-01..05`) | 2 (`WO-HIST-XP-001`, `002`) | Rp 3.200.000 | **70 / 100** | `HIGH` | 5 faktor (`moderate_odometer` +15, `vehicle_age_moderate` +10, `moderate_usage_frequency` +10, `frequent_maintenance` +25, `high_cost_or_downtime` +10) |

---

## 7. Transaksi Reservasi, Invoice, Maintenance & GPS Demo

### Reservasi & Invoice Utama
- `MVR-DEMO-001` (`MKS-0001`, Confirmed, Rp 1.050.000) ↔ `INV-DEMO-2026-001` (`PAID`)
- `MVR-DEMO-002` (`MKS-0002`, Confirmed, Rp 1.650.000) ↔ `INV-DEMO-2026-002` (`PAID`)
- `MVR-DEMO-003` (`GWA-0001`, Pending Payment, Rp 700.000) ↔ `INV-DEMO-2026-003` (`UNPAID`)
- `DEMO-PICKUP` (`MKS-0002`, Confirmed) → siap proses Pickup & e-BAST
- `DEMO-ACTIVE` (`MKS-0001`, Confirmed + `RentalTransaction` aktif) → siap proses Return
- `DEMO-DONE` (`MKS-0001`, Confirmed + `RNT-DEMO-DONE` completed) → kontribusi histori BI & DSS

### Maintenance Work Order & Jadwal
- `WO-DEMO-2026-001` (`MKS-0003` Honda Brio, `corrective`, `in_progress`, Rp 270.000) → memblokir unit di Fleet
- `WO-DEMO-2026-002` (`MKS-0002` Toyota Fortuner, `preventive`, `verified`, Rp 875.000)
- `WO-HIST-XP-001` & `WO-HIST-XP-002` (`MKS-0004` Mitsubishi Xpander, `corrective`, `verified`, total Rp 3.200.000) → data historis Predictive Maintenance & biaya BI
- Jadwal `Servis Berkala 60.000 km` (`MKS-0004`, status `due`) & `Servis Rutin 20.000 km` (`MKS-0001`, status `upcoming`)

### GPS Monitoring & Geofence (Mode Simulasi)
- Geofence: `Area Operasional Makassar` (Polygon aktif, Cabang Makassar)
- Device Simulasi: `GPS-MKS-0001` (Avanza), `GPS-MKS-0002` (Fortuner), `GPS-GWA-0001` (Xenia — memiliki 1 `GeofenceEvent` tipe `exited`)
