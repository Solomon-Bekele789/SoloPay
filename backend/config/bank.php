<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Default Bank Disbursement Driver
    |--------------------------------------------------------------------------
    | Supported: "simulated", "cbe", "awash"
    |
    | "simulated" logs simulated transfers for local development and demos.
    | "cbe" and "awash" use HttpBankApiDriver once bank API credentials
    | are configured in .env.
    */
    'default' => env('BANK_DRIVER', 'simulated'),

    'drivers' => [
        'cbe' => [
            'base_url'  => env('CBE_API_URL', ''),
            'api_key'   => env('CBE_API_KEY', ''),
            'client_id' => env('CBE_CLIENT_ID', ''),
            'timeout'   => (int) env('BANK_API_TIMEOUT', 20),
        ],

        'awash' => [
            'base_url'  => env('AWASH_API_URL', ''),
            'api_key'   => env('AWASH_API_KEY', ''),
            'client_id' => env('AWASH_CLIENT_ID', ''),
            'timeout'   => (int) env('BANK_API_TIMEOUT', 20),
        ],
    ],
];
