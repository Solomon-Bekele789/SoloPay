<?php

namespace App\Services\Sms;

use App\Services\Sms\Drivers\AfricasTalkingSmsDriver;
use App\Services\Sms\Drivers\AfroMessageSmsDriver;
use App\Services\Sms\Drivers\LogSmsDriver;
use InvalidArgumentException;

class SmsManager
{
    private array $drivers = [];

    public function driver(?string $name = null): SmsGatewayInterface
    {
        $name = $name ?? config('sms.default', 'log');

        if (!isset($this->drivers[$name])) {
            $this->drivers[$name] = $this->resolve($name);
        }

        return $this->drivers[$name];
    }

    private function resolve(string $name): SmsGatewayInterface
    {
        return match ($name) {
            'log' => new LogSmsDriver(),
            'africastalking' => new AfricasTalkingSmsDriver(
                username: config('sms.drivers.africastalking.username', 'sandbox'),
                apiKey: config('sms.drivers.africastalking.api_key', ''),
                defaultFrom: config('sms.drivers.africastalking.from', 'SoloPay')
            ),
            'afromessage' => new AfroMessageSmsDriver(
                token: config('sms.drivers.afromessage.token', ''),
                senderId: config('sms.drivers.afromessage.sender_id', 'SoloPay')
            ),
            default => throw new InvalidArgumentException("Unsupported SMS driver [{$name}]. Supported: log, africastalking, afromessage."),
        };
    }

    /**
     * Helper to send SMS using the default driver directly.
     */
    public function send(string $phone, string $message, ?string $senderId = null): array
    {
        return $this->driver()->send($phone, $message, $senderId);
    }
}
