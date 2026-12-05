# Modul Rental (PR-004) — Rental Management

Owner: **Yusuf** · Lokasi: `app/Modules/Rental` · Route: `routes/rental.php`

## Alur

```
Reservation Confirmed (sudah dibayar, Billing)
   │  pickup: inspeksi + km awal + foto
   ▼
Rental ACTIVE ─────────── kendaraan: Booked -> Rented
   │  return: km akhir + inspeksi + foto + kerusakan + biaya/denda
   ▼
Rental RETURNED ───────── kendaraan masih Rented (belum boleh disewa)
   │  complete
   ▼
Rental COMPLETED ──────── kendaraan: Available (layak) / Maintenance (rusak berat)
```

Rental tidak bisa Completed sebelum return dan inspeksi tercatat (D-32).

## Tabel

| Tabel | Isi |
|---|---|
| `rental_transactions` | Transaksi rental dari satu reservation (`reservation_id` UNIQUE). Waktu & petugas pickup/return/complete, km awal/akhir, status. `open_vehicle_id` UNIQUE menjamin satu kendaraan hanya punya satu rental terbuka (dijaga database). |
| `rental_inspections` | Inspeksi `pickup` & `return` (maks satu per jenis): km, BBM, kondisi, checklist, catatan. Foto di `media_attachments`. |
| `rental_damage_reports` | Kerusakan saat return: tingkat (`minor`/`major`), bagian, deskripsi, estimasi biaya. Foto di `media_attachments`. |
| `rental_charges` | Biaya tambahan/denda (`late_return`, `damage`, `fuel`, `cleaning`, `extra_km`, `other`), nominal diinput petugas (D-33). `invoice_id` untuk Billing (D-34). |

## Aturan bisnis yang dijaga

- Pickup hanya untuk reservation `confirmed`, belum pernah di-pickup, dan periodenya belum berakhir.
- Customer harus eligible (`CustomerEligibility`, modul Caca).
- Kendaraan harus Available/Booked, tidak rusak berat, tidak diblokir Maintenance (`MaintenanceBlockChecker`, modul Shalom), dan tidak punya rental terbuka.
- Km pickup >= km tercatat kendaraan; km return >= km pickup (D-31).
- Kondisi kendaraan setelah return = terburuk antara hasil inspeksi dan kerusakan yang dilaporkan.
- Semua perubahan status kendaraan lewat `ChangeVehicleStatus` (histori + audit), semua aksi rental tercatat di audit log (`rental.pickup`, `rental.return`, `rental.complete`).

## Kontrak untuk modul lain

| Kebutuhan | Cara pakai |
|---|---|
| Billing (Gizalda): menagih biaya tambahan | `RentalCharge::whereNull('invoice_id')` per rental; isi `invoice_id` setelah ditagih. Total: `$rental->totalCharges()`. |
| BI (Anmul): utilisasi & rental | `rental_transactions` (`picked_up_at`, `returned_at`, `status`, `distanceKm()`, `isLate()`), `rental_charges`. |
| Histori kendaraan (Admin/Manager) | `$vehicle->rentalTransactions()` atau halaman `fleet.vehicles.rentals`. |

## Route

| Method | URI | Nama |
|---|---|---|
| GET | `/rentals` | `rentals.index` (filter: `status`, `branch_id`, `search` kode rental/plat/booking) |
| GET/POST | `/reservations/{reservation}/pickup` | `rentals.pickup.create`, `rentals.pickup.store` |
| GET | `/rentals/{rental}` | `rentals.show` |
| GET/POST | `/rentals/{rental}/return` | `rentals.return.create`, `rentals.return.store` |
| POST | `/rentals/{rental}/complete` | `rentals.complete` |
| GET | `/fleet/vehicles/{vehicle}/rentals` | `fleet.vehicles.rentals` (histori rental kendaraan) |
| GET | `/rentals/photos/{media}` | `rentals.photo` (foto privat, dengan otorisasi) |

## Hak akses (usulan, D-36)

| Role | rental.view | pickup | return | complete |
|---|---|---|---|---|
| Admin Rental | ✓ | ✓ | ✓ | ✓ |
| Manager Cabang | ✓ | ✓ | ✓ | ✓ |
| Finance Staff, Teknisi | ✓ | – | – | – |
| Owner | ✓ (semua cabang) | – | – | – |

Akses dibatasi cabang: cabang pickup, atau cabang tujuan return.

## Setup lokal

```bash
php artisan migrate
php artisan db:seed --class=DemoSeeder         # akun demo, cabang, customer verified, armada demo
php artisan db:seed --class=RentalDemoSeeder   # DEMO-PICKUP (siap pickup) + DEMO-ACTIVE (siap return)
php artisan test tests/Feature/Rental          # 17 test
```
