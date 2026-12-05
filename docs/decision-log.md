# Decision Log

| ID | Keputusan / usulan | Status |
|----|--------------------|--------|
| D-01 | Tabel `media_attachments` dibuat dari ERD (domain Shared Media), tetapi owner modul belum ditetapkan. | OPEN - sepakati owner tim |
| D-02 | `audit_logs` ditambah kolom `module` dan `record_id` sesuai PR-015. | Diusulkan |
| D-03 | Formula Dynamic Pricing: PR-007 (dengan Risk Multiplier) vs BR-002 (ringkas). | OPEN |
| D-04 | Hak akses System Administrator dan approval Manager Cabang. | OPEN |
| D-05 | Provider GPS, mapping, notification, object storage. | OPEN |
| D-06 | Definisi formula KPI dashboard BI. | OPEN || D-08 | FK `reservations.customer_id` -> customers dan `vehicle_id` -> vehicles belum dipasang (tabel milik Caca/Yusuf). Tambahkan lewat migration terpisah setelah tabel tersedia. | OPEN - menunggu tabel rekan |
| D-09 | Satuan durasi rental (hari/jam/blok 24 jam). Placeholder: `config/reservation.php` `duration_unit=day`. | OPEN |
| D-10 | Durasi hold menunggu pembayaran. Placeholder 30 menit (`hold_minutes`). | OPEN |
| D-11 | Policy pembatalan dan status CANCELLED/EXPIRED. Placeholder: batal hanya pada pending_payment/booked. | OPEN |
| D-12 | `Unintegrated*Eligibility` (allow-all) hanya placeholder kontrak ke modul Customer/Fleet. Wajib diganti implementasi nyata sebelum production (BR-003, BR-004, BR-005). | OPEN - blocker production |
| D-13 | Kepemilikan reservasi oleh customer sementara lewat `created_by` sampai ada kontrak user -> customer. | OPEN |
| D-14 | Lokasi pickup = `branch_id`, return = `return_branch_id` (DERIVED; ERD hanya memuat `branches`). Perlu konfirmasi ERD bersama. | Diusulkan |
| D-15 | Uji concurrency sungguhan (dua koneksi MySQL) belum ada; `VehicleLock` memakai GET_LOCK sampai tabel vehicles tersedia (lalu SELECT FOR UPDATE). | OPEN |
