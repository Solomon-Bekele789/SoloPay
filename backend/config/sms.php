<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Default SMS Driver
    |--------------------------------------------------------------------------
    | Supported: "log", "africastalking", "afromessage"
    |
    | "log" is ideal for development and offline testing.
    | "africastalking" connects to sandbox (free) or production.
    | "afromessage" connects to Ethiopian local telco gateway.
    */
    'default' => env('SMS_DRIVER', 'log'),

    'default_sender_id' => env('SMS_SENDER_ID', 'SoloPay'),

    'drivers' => [
        'africastalking' => [
            'username' => env('AFRICASTALKING_USERNAME', 'sandbox'),
            'api_key'  => env('AFRICASTALKING_API_KEY', ''),
            'from'     => env('AFRICASTALKING_FROM', 'SoloPay'),
        ],

        'afromessage' => [
            'token'     => env('AFROMESSAGE_TOKEN', ''),
            'sender_id' => env('AFROMESSAGE_SENDER_ID', 'SoloPay'),
        ],
    ],
];
