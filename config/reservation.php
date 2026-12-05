<?php

/*
 | Seluruh nilai di bawah adalah PLACEHOLDER (status OPEN) sampai policy booking
 | disahkan pemilik produk. Lihat docs/decision-log.md (D-09, D-10, D-11).
 */
return [
    // Satuan durasi rental belum disahkan (hari kalender / jam / blok 24 jam).
    'duration_unit' => 'day',

    // Lama kendaraan ditahan menunggu pembayaran.
    'hold_minutes' => 30,

    // Status yang masih boleh dibatalkan customer (policy pembatalan final belum ada).
    'cancellable_statuses' => ['pending_payment', 'booked'],

    // Status yang memblokir kendaraan pada rentang waktunya.
    'blocking_statuses' => ['pending_payment', 'booked', 'confirmed'],
];
