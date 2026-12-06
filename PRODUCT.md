# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

1. **Pelanggan (Customer)**: Individu, keluarga, dan pelaku perjalanan bisnis yang ingin mencari, membandingkan, memesan, dan membayar sewa kendaraan lintas cabang secara mandiri, serta memantau jadwal perjalanan dan verifikasi identitas (KTP/SIM).
2. **Admin Rental**: Staf operasional cabang yang menangani antrean serah terima (pengambilan) dan pengembalian kendaraan, pencatatan kondisi/kerusakan, serta verifikasi dokumen pelanggan.
3. **Finance Staff**: Staf keuangan yang memantau tagihan lunas vs belum dibayar, pencocokan pembayaran online (DOKU), pengembalian dana (refund), dan aturan tarif otomatis.
4. **Teknisi**: Staf bengkel yang mengerjakan tugas servis rutin maupun perbaikan, mencatat pemakaian suku cadang, dan menindaklanjuti pengingat prediksi servis.
5. **Manager Cabang & Owner**: Pimpinan cabang dan pemilik bisnis yang memantau kinerja pendapatan, tingkat pemakaian armada, pemeriksaan transaksi berisiko tinggi, pantauan GPS/batas wilayah, laporan bisnis, serta rekomendasi pengembangan armada dan cabang.
6. **System Administrator**: Admin utama yang mengelola peran, hak akses, penempatan cabang pengguna, dan memantau catatan aktivitas keamanan.

## Product Purpose

MOVARA adalah platform layanan dan pengelolaan rental kendaraan multi-cabang yang menyatukan portal pemesanan pelanggan (B2C) dengan sistem operasional internal (6 peran staf/manajemen) dalam satu ekosistem terpadu.

Keberhasilan produk berarti:
- Bagi pelanggan: menemukan mobil yang tepat, melihat perkiraan biaya secara transparan, memesan langsung dari halaman detail tanpa mengisi form berulang, dan segera diarahkan ke pembayaran tagihan.
- Bagi tim internal: menjalankan operasional harian tiap cabang dengan antarmuka yang disesuaikan per peran, anti bentrok jadwal, terverifikasi, dan didukung fitur analitik cerdas (tarif otomatis, pemeriksaan risiko, prediksi servis, pantauan GPS, laporan bisnis, rekomendasi cabang).
- Untuk konteks saat ini: siap digunakan untuk demo/presentasi proyek sekaligus simulasi operasional bisnis rental multi-cabang secara penuh.

## Positioning

Satu platform rental kendaraan multi-cabang yang tidak berhenti pada transaksi dasar — menggabungkan pengalaman sewa modern yang ramah pelanggan (katalog visual, pemesanan satu tahap langsung ke tagihan, diskon member otomatis) dengan kemampuan cerdas operasional (perhitungan tarif otomatis, penilaian risiko 5 faktor, prediksi jadwal servis berbasis riwayat & jarak tempuh, pelacakan GPS dengan batas wilayah, dan rekomendasi pengelolaan cabang).

## Operating Context

- **Alur Pelanggan**: Halaman Awal publik → Daftar/Masuk → Beranda Pelanggan (`/dashboard`) → Katalog Armada (`/catalog`) → Detail & Pesan Langsung (`/catalog/{vehicle}`) → Tagihan & Pembayaran (`/billing/invoices/{id}`) → Perjalanan Saya (`/reservations`) & Profil/Verifikasi (`/customer/profile`).
- **Alur Staf & Manajemen**: Beranda peran masing-masing (`/dashboard`) dengan navigasi sidebar sesuai hak akses peran dan cakupan cabang.
- **Lingkungan Lokal/Demo**: Berjalan secara lokal dengan Laravel + Inertia + React + Vite + MySQL (Laragon), didukung data demo lengkap (`FullSystemDemoSeeder` / `DemoSeeder`).

## Capabilities and Constraints

- **Fungsionalitas Inti**: Katalog & Reservasi anti bentrok jadwal, Tarif Otomatis, Tagihan & Pembayaran Online (DOKU + rekonsiliasi + pengembalian dana), Serah Terima & Pengembalian Armada + laporan kerusakan, Perawatan & Prediksi Servis, Pantau GPS & Batas Wilayah, Pemeriksaan Risiko Transaksi, Laporan Bisnis & Rekomendasi Cabang, Notifikasi lintas modul, serta Hak Akses & Catatan Aktivitas.
- **Batasan Teknis**: Perubahan tampilan tidak boleh merusak rute backend, kontrak props Inertia, izin akses (RBAC/Policy), atau rangkaian pengujian otomatis (`php artisan test`).
- **Kebijakan Bahasa**: Seluruh teks antarmuka wajib menggunakan Bahasa Indonesia penuh yang alami, jelas, dan mudah dipahami tanpa istilah coding atau jargon teknis sistem.

## Brand Commitments

- **Nama Brand**: MOVARA.
- **Kepribadian & Suara**: Profesional, terpercaya, ramah pelanggan, transparan, dan modern — cocok untuk layanan sewa kendaraan multi-cabang.
- **Aset Visual Tersedia**: Fotografi lokal di `public/images/movara/` (`hero-showroom.jpg`, `auth-backdrop.jpg`, `fleet-city.jpg`, `fleet-mpv.jpg`, `fleet-suv.jpg`).

## Evidence on Hand

- **Data Demo Terstruktur**: `database/seeders/DemoSeeder.php` dan `database/seeders/FullSystemDemoSeeder.php` menyediakan akun 7 peran, armada lintas cabang, reservasi, tagihan, data perawatan, risiko, dan pemantauan.
- **Konten Demo Publik**: Testimoni dan statistik ringkas pada halaman awal publik diizinkan menggunakan data demo yang realistis dan konsisten untuk keperluan presentasi.
- **Verifikasi Otomatis**: 162 pengujian otomatis (`php artisan test`) yang memverifikasi seluruh alur peran dan modul inti.

## Product Principles

1. **Alur Tanpa Gesekan**: Hindari langkah atau pengisian formulir yang berulang; setiap aksi utama mengarahkan pengguna langsung ke langkah logis berikutnya (misalnya pesan mobil langsung ke halaman tagihan).
2. **Tampilan Sesuai Peran**: Pelanggan melihat pengalaman layanan sewa yang sederhana dan menarik; setiap peran internal melihat alat kerja yang fokus pada tugasnya, bukan satu dashboard generik.
3. **Bahasa Manusia, Bukan Bahasa Sistem**: Label status, tombol, judul, dan pesan kesalahan selalu menggunakan Bahasa Indonesia sehari-hari yang langsung dimengerti.
4. **Transparansi Harga & Status**: Rincian tarif, diskon member, batas waktu pembayaran, dan tahap proses selalu ditampilkan jelas sebelum pengguna mengambil keputusan.
5. **Keutuhan Satu Brand**: Meskipun tata letak berbeda antara publik, pelanggan, dan staf, keseluruhan aplikasi tetap terasa sebagai satu produk MOVARA yang konsisten.
