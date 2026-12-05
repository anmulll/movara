<?php

return [
    'env' => env('DOKU_ENV', 'sandbox'),
    'client_id' => env('DOKU_CLIENT_ID', ''),
    'secret_key' => env('DOKU_SECRET_KEY', ''),
    'base_url' => env('DOKU_BASE_URL') ?: (
        env('DOKU_ENV', 'sandbox') === 'production'
            ? 'https://api.doku.com'
            : 'https://api-sandbox.doku.com'
    ),
    'checkout_path' => '/checkout/v1/payment',
    'status_path_prefix' => '/orders/v1/status/',
    'payment_due_minutes' => (int) env('DOKU_PAYMENT_EXPIRY_MINUTES', 60),
    'notification_url' => env('DOKU_NOTIFICATION_URL'),
    'return_url' => env('DOKU_RETURN_URL'),
];
