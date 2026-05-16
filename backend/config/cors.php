<?php

return [

    // Which API paths CORS applies to
    'paths' => ['api/*'],

    // Read allowed origins from the environment variable.
    // Supports multiple origins as a comma-separated list:
    //   FRONTEND_URL=https://app.solopay.et,https://www.solopay.et
    // Falls back to localhost:5173 for local development.
    'allowed_origins' => array_filter(
        array_map(
            'trim',
            explode(',', env('FRONTEND_URL', 'http://localhost:5173'))
        )
    ),

    'allowed_origins_patterns' => [],

    'allowed_methods' => ['*'],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    // Must be true for Sanctum cookie-based auth (SPA mode).
    // Safe to keep true for token-based auth as well.
    'supports_credentials' => true,

];