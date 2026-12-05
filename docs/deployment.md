# Panduan Deployment Railway — MOVARA

Dokumen ini mengacu pada **System Architecture & Database Design (Bagian 4)**, **PRD (Bagian 10.1)**, dan **SRS (Bagian 9.1)**.

---

## 1. Arsitektur Service di Railway

Satu project Railway per environment (`staging` dan `production`) terdiri dari **5 service**:

| Service | Sumber | Start Command | Akses |
|---|---|---|---|
| `web` | Repo GitHub (branch `develop` untuk staging, `main` untuk production) | `bash scripts/railway-web.sh` (default `railway.json`) | Public HTTPS + custom domain |
| `queue-worker` | Repo GitHub (sama) | `bash scripts/railway-worker.sh` | Private |
| `scheduler` | Repo GitHub (sama) | `bash scripts/railway-scheduler.sh` (**1 replica saja**) | Private |
| `MySQL` | Railway Managed MySQL 8.4 LTS | Managed | Private networking |
| `Redis` | Railway Managed Redis | Managed | Private networking |

> **Penting:** Container aplikasi bersifat *ephemeral*. Upload dokumen identitas (`customer_documents`) dan foto inspeksi **wajib** memakai object storage S3-compatible (`FILESYSTEM_DISK=s3`, lihat `OD-15`), bukan filesystem lokal.

---

## 2. Environment Variables Wajib (`staging` / `production`)

Set seluruh variabel berikut di **Railway Variables** (Shared / per service), **jangan pernah** disimpan di source code atau Git:

- **App:** `APP_NAME=MOVARA`, `APP_ENV=production` (atau `staging`), `APP_DEBUG=false`, `APP_KEY`, `APP_URL=https://<domain>`
- **Security:** `SESSION_SECURE_COOKIE=true`, `SESSION_DRIVER=database` (atau `redis`)
- **Database:** `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` *(referensikan dari service MySQL Railway)*
- **Redis & Queue:** `CACHE_STORE=redis`, `QUEUE_CONNECTION=redis`, `REDIS_URL` *(referensikan dari service Redis Railway)*
- **Object Storage (OD-15):** `FILESYSTEM_DISK=s3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET`, `AWS_ENDPOINT`, `AWS_USE_PATH_STYLE_ENDPOINT`
- **DOKU Checkout:** `DOKU_ENV=sandbox` *(staging)* / `production` *(prod)*, `DOKU_CLIENT_ID`, `DOKU_SECRET_KEY`, `DOKU_BASE_URL`

---

## 3. Release Checklist

1. Pastikan seluruh PR sudah lulus CI (`.github/workflows/tests.yml` & `lint.yml`) dan di-review.
2. Pastikan keputusan terbuka yang berdampak pada transaksi produksi (`OD-01` s/d `OD-16`, khususnya formula pricing & placeholder `Unintegrated*`) sudah ditutup sebelum rilis production.
3. Deploy ke **staging** (`develop`) terlebih dahulu; verifikasi `scripts/railway-web.sh` menjalankan `migrate --force` tanpa error.
4. Jalankan **Smoke Test** di staging (Bagian 4 di bawah).
5. Merge `develop` ke `main` lewat PR, lalu deploy ke **production**.
6. Pastikan service `scheduler` hanya memiliki **1 replica** agar task periodik tidak tereksekusi ganda.

---

## 4. Smoke Test Pasca-Deploy

- [ ] `GET /up` mengembalikan HTTP `200 OK` (healthcheck Railway hijau).
- [ ] Halaman `/login` terbuka via HTTPS tanpa error mixed-content atau Vite manifest.
- [ ] Login & logout berjalan normal dan tercatat di `audit_logs` dengan IP client asli (`TrustProxies`).
- [ ] Akses `/reservations`, `/pricing`, `/risk`, `/bi`, `/dss`, `/admin/rbac`, `/audit-logs` sesuai role masing-masing (role tidak berhak mendapat `403`).
- [ ] `queue-worker` memproses job antrean tanpa error di log Railway.
- [ ] Endpoint webhook DOKU dapat dijangkau via HTTPS dan menolak signature tidak valid.

---

## 5. Prosedur Rollback & Migration Aman

- **Pola Migration:** Untuk perubahan skema besar yang melibatkan lebih dari satu service/replica, gunakan pola **expand → migrate data → contract** agar versi kode lama tetap kompatibel selama rolling deploy.
- **Rollback Aplikasi:** Gunakan fitur **Redeploy / Rollback** pada dashboard Railway untuk mengembalikan container `web`, `queue-worker`, dan `scheduler` ke deployment stabil sebelumnya.
- **Rollback Database:** Jangan jalankan `migrate:rollback` secara membabi buta di production jika sudah ada data baru. Gunakan backup otomatis MySQL Railway atau buat migration baru yang aman (*forward-fix*).
