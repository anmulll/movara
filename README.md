# MOVARA - Vehicle Rental Management System

Modular monolith: Laravel + React 19 + TypeScript (Inertia.js), MySQL 8.4, Redis, DOKU Checkout, Railway.

## Menjalankan secara lokal
1. `composer install` dan `npm install`
2. `cp .env.example .env` lalu `php artisan key:generate`
3. Buat database `movara` di MySQL, sesuaikan kredensial `DB_*` di `.env`
4. `php artisan migrate`
5. `composer dev` (server, queue, Vite)

## Struktur
- `app/Modules/<Modul>` - domain per modul (Identity, Branches, Fleet, Reservation, Rental, Billing, Pricing, Maintenance, Monitoring, Risk, Intelligence, Notification, Audit)
- `app/Shared/Support` - DTO, enum, helper, contract bersama
- `resources/js/pages` - halaman Inertia per modul

## Alur Git
- `main`: stabil, tanpa commit langsung. `develop`: integrasi.
- Feature: `feature/<nama>/<issue-id>-<slug>` dari `develop`; PR ke `develop`.
- Commit: `feat|fix|test|docs(<module>): <ringkasan>`
- Jangan commit `.env` atau credential. Jangan ubah migration yang sudah merged; buat migration baru.

## Catatan keputusan
Lihat [docs/decision-log.md](docs/decision-log.md).