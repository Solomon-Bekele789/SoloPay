<?php

namespace App\Services\Sms;

interface SmsGatewayInterface
{
    /**
     * Send an SMS message to a recipient.
     *
     * @param string $phone Recipient phone number (e.g. +251911234567)
     * @param string $message Text content of the SMS
     * @param string|null $senderId Optional custom Alphanumeric Sender ID
     * @return array [
     *     'success'    => bool,
     *     'provider'   => string,
     *     'message_id' => ?string,
     *     'error'      => ?string,
     *     'raw'        => mixed
     * ]
     */
    public function send(string $phone, string $message, ?string $senderId = null): array;
}
