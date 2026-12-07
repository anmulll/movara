# MOVARA — Demo Runbook (Panduan Demonstrasi 12–15 Menit)

Dokumen ini berisi panduan langkah demi langkah untuk mendemonstrasikan seluruh kapabilitas MOVARA secara terstruktur, mulai dari persiapan teknis hingga narasi presenter dan antisipasi kendala.

---

## 1. Persiapan Lingkungan Sebelum Demo

### Opsi A — Menggunakan Staging/Live Railway (Direkomendasikan untuk Presentasi)
- Buka `https://movara.namss.my.id` (pastikan koneksi internet stabil).

### Opsi B — Menjalankan Secara Lokal
1. Nyalakan service **MySQL 8.4** (port `3306`) melalui Laragon/XAMPP/Windows Services.
2. Pastikan migrasi dan data demo sudah terisi (hanya di `APP_ENV=local`, **jangan jalankan di production**):
   ```powershell
   php artisan migrate
   php artisan db:seed --class=FullSystemDemoSeeder
   ```
3. Jalankan server aplikasi dan build frontend:
   ```powershell
   npm run build
   php artisan serve
   ```
4. Buka `http://127.0.0.1:8000`.

### Setup Browser (Wajib Agar Transisi Cepat)
- **Window 1 (Browser Normal):** Halaman Welcome & akun **Customer**.
- **Window 2 (Incognito / Profil Kedua):** Akun **Staff & Manajemen** (Admin Rental, Finance Staff, Teknisi, Owner, System Administrator).

---

## 2. Daftar Akun Demo (Lokal / Staging)

| Role | Email | Cakupan Cabang | Keterangan |
|---|---|---|---|
| Customer | `customer@movara.test` | — | Akun terverifikasi, Membership Silver |
| Admin Rental | `admin@movara.test` | Cabang Makassar | Operasional pickup, return, armada, monitoring |
| Finance Staff | `finance@movara.test` | Cabang Makassar | Billing, invoice, rekonsiliasi, refund |
| Teknisi | `teknisi@movara.test` | Cabang Makassar | Work order, sparepart, predictive maintenance |
| Manager Cabang | `manager@movara.test` | Cabang Makassar | Approval aturan, verifikasi WO, risk review |
| Owner | `owner@movara.test` | Global (Semua Cabang) | BI full, DSS, Dynamic Pricing, Risk |
| System Administrator | `sysadmin@movara.test` | Global | RBAC, manajemen user, Audit Log |

> **Catatan Keamanan:** Kata sandi akun demo lokal dikonfigurasi pada seeder lokal (`DemoSeeder`) dan tidak dicantumkan pada dokumen ini. Jangan pernah menggunakan akun demo di lingkungan produksi.

---

## 3. Skenario Demonstrasi End-to-End (12–15 Menit)

### Babak 1 — Halaman Welcome & Simulasi Publik (1,5 menit · Window 1)
1. **Buka:** `/` (Halaman Welcome).
2. **Aksi:**
   - Tampilkan hero layar penuh (`100svh`), lalu scroll perlahan ke bagian **Koleksi Kelas Armada** dan **Simulasi Biaya**.
   - Pada **Simulasi Biaya**, ubah kelas kendaraan (`MPV Keluarga` → `SUV Eksekutif`), ubah durasi (`3 Hari` → `5 Hari`), dan pilih tingkat member `Gold (10%)`.
   - Klik tombol tema **Dark/Light Mode** di header.
3. **Hasil Diharapkan:** Estimasi harga berubah halus secara real-time beserta rincian potongan member.
4. **Narasi Presenter:** *"MOVARA menyediakan landing page responsif yang langsung memudahkan calon pelanggan menghitung perkiraan biaya secara transparan sebelum mendaftar. Akun yang mendaftar mandiri otomatis dibatasi hanya sebagai Customer."*

---

### Babak 2 — Customer: Katalog, Compare, Booking & Voucher (2,5 menit · Window 1)
1. **Login:** `customer@movara.test` → otomatis masuk `/dashboard` atau `/catalog`.
2. **Aksi:**
   - Buka **Katalog Armada** (`/catalog`).
   - Centang 2 unit (misal `Toyota Avanza` dan `Toyota Fortuner`), klik **Bandingkan** untuk menampilkan perbandingan spesifikasi berdampingan.
   - Klik detail `Toyota Avanza (MKS-0001)` → tunjukkan **Kalender Ketersediaan Visual**.
   - Pilih tanggal sewa **3 hari** yang kosong, masukkan kode promo **`MOVARA10`**, klik validasi promo, lalu kirim reservasi.
3. **Hasil Diharapkan:**
   - Sistem membuat reservasi dengan kode booking unik, menghitung harga otomatis dari rule aktif + diskon Silver + voucher `MOVARA10`, lalu mengarahkan ke halaman **Tagihan / Invoice**.
   - Tunjukkan rincian subtotal, diskon voucher, dan total akhir yang konsisten.
4. **Narasi Presenter:** *"Sistem mengunci ketersediaan unit secara real-time dengan pencegahan double booking. Harga dikunci sebagai price snapshot pada saat pemesanan sehingga tidak berubah meskipun aturan harga diperbarui di kemudian hari."*

---

### Babak 3 — Dynamic Pricing: Scenario A vs Scenario B (2 menit · Window 2)
1. **Login:** `owner@movara.test` → buka menu **Dynamic Pricing** (`/pricing`).
2. **Aksi:**
   - Tunjukkan rule aktif saat ini: **`default v1`** (`formula_key: multiplicative_v1`, `demand_multiplier: 1.0000`, `risk_multiplier_enabled: false` sesuai keputusan D-22).
   - Jalankan **Simulasi Kalkulator**: `Base Price = 350000`, `Hari = 3`, `Diskon Member = 0.05` (Silver) → **Hasil Scenario A: Rp 997.500**.
   - Klik **Aktifkan** pada draft **`demo_high_demand v1`** (`demand_multiplier: 1.2500`).
   - Jalankan ulang kalkulator dengan parameter yang persis sama → **Hasil Scenario B: Rp 1.246.875** (selisih +Rp 249.375 karena multiplier permintaan 1,25x).
   - Buka kembali invoice reservasi dari Babak 2 di Window 1 → tunjukkan bahwa total tagihan transaksi lama **tidak ikut berubah** (bukti immutability snapshot).
   - Klik **Aktifkan** kembali pada **`default v1`** untuk mengembalikan tarif normal.
3. **Narasi Presenter:** *"Dynamic Pricing menggunakan formula multiplicative_v1 yang transparan per komponen. Perubahan aturan hanya berlaku untuk transaksi baru tanpa mengganggu transaksi yang sudah tercatat."*

---

### Babak 4 — Billing, DOKU & Finance Staff (1,5 menit · Window 2)
1. **Login:** `finance@movara.test` → buka **Tagihan & Pembayaran** (`/billing/invoices`).
2. **Aksi:**
   - Tunjukkan daftar invoice (termasuk invoice dari Babak 2 dan `INV-DEMO-2026-003`).
   - Buka detail invoice → tunjukkan rincian komponen tagihan dan tombol **Export CSV** pada halaman daftar invoice.
   - Jelaskan alur **DOKU Checkout**: tombol bayar menghasilkan payment URL sandbox; status berubah menjadi `PAID` **hanya** melalui webhook server-to-server berverifikasi tanda tangan **HMAC-SHA256** (bukan return URL browser).
3. **Narasi Presenter:** *"Integrasi pembayaran menjaga keamanan finansial dengan verifikasi HMAC-SHA256, cek kesesuaian nominal & mata uang, serta idempotensi agar webhook ganda tidak memproses pembayaran dua kali."*

---

### Babak 5 — Operasional Rental, Timeline, Maintenance Block & GPS (2,5 menit · Window 2)
1. **Login:** `admin@movara.test`.
2. **Aksi:**
   - Buka **Timeline Armada** (`/fleet/timeline`) untuk memperlihatkan jadwal Gantt per unit.
   - Buka **Rental Operations** → pilih reservasi `DEMO-PICKUP` (`Toyota Fortuner MKS-0002`) → lakukan **Pickup**: isi odometer, level BBM, ceklis kondisi, dan **gambar tanda tangan digital e-BAST** langsung di layar.
   - Tunjukkan **Integrasi Maintenance ↔ Fleet**: pada daftar kendaraan, tunjukkan `Honda Brio (MKS-0003)` berstatus **Maintenance** (terikat `WO-DEMO-2026-001`) sehingga otomatis diblokir dari pemesanan baru.
   - Buka **GPS Monitoring** (`/monitoring`): tunjukkan peta MapLibre Makassar–Gowa, posisi unit simulasi, geofence, dan klik **Simulasi Lokasi** untuk memicu pembaruan titik secara langsung.
3. **Narasi Presenter:** *"Serah terima sudah paperless menggunakan e-BAST bertanda tangan digital, jadwal armada terpantau visual, unit di bengkel otomatis terkunci dari katalog, dan lokasi armada terpantau di peta MapLibre."*

---

### Babak 6 — Predictive Maintenance, Risk, BI, DSS & Audit (2,5 menit · Window 2)
1. **Login:** `teknisi@movara.test` (atau `manager@movara.test`):
   - Buka **Predictive Maintenance** (`/predictive-maintenance`).
   - Klik **Evaluasi Seluruh Armada** → bandingkan **Vehicle A (`MKS-0001 Avanza` — LOW, skor 0/100)** vs **Vehicle B (`MKS-0004 Xpander` — HIGH, skor 70/100 dengan 5 triggered factors)**.
   - Klik **Jadwalkan Servis** pada prediksi `MKS-0004` untuk mengonversinya menjadi `MaintenanceSchedule`.
2. **Login:** `owner@movara.test`:
   - Buka **Risk & Fraud** (`/risk`): tunjukkan Rule Set aktif (5 faktor, total bobot 100%) dan assessment `HIGH (68/100)` lengkap dengan rincian 5 faktor serta tombol tinjauan manual.
   - Buka **Business Intelligence** (`/bi`): tunjukkan 5 KPI resmi, grafik pendapatan per cabang, dan tombol **Export CSV**.
   - Buka **Decision Support System** (`/dss`): jalankan analisis `Vehicle Acquisition`, `Fleet Retirement`, dan `Branch Performance` untuk menunjukkan ringkasan indikator & rekomendasi.
3. **Penutup (opsional 30 detik) — Login `sysadmin@movara.test`:**
   - Buka **RBAC** (`/admin/rbac`) dan **Audit Log** (`/audit-logs`) untuk memperlihatkan rekam jejak seluruh aksi demo secara otomatis.

---

## 4. Antisipasi Jika Terjadi Kendala Saat Demo

| Situasi | Langkah Antisipasi |
|---|---|
| Koneksi internet lambat / peta MapLibre lambat memuat tile | Refresh 1x; jelaskan bahwa data koordinat & geofence event tetap tersaji di tabel bawah peta. |
| Kendaraan yang dipilih bentrok tanggal saat booking live | Pilih tanggal mulai `+10 hari` sampai `+13 hari` ke depan agar pasti kosong di kalender ketersediaan. |
| Kredensial DOKU sandbox timeout / jaringan kampus memblokir API eksternal | Tunjukkan arsitektur & bukti lulus 14 automated tests DOKU (`PaymentCheckoutTest` & `DokuWebhookAndRefundTest`). |
| Service MySQL lokal belum menyala | Jalankan service MySQL terlebih dahulu atau langsung beralih ke URL live `https://movara.namss.my.id`. |
