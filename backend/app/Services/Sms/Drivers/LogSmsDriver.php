<?php

namespace App\Services\Sms\Drivers;

use App\Services\Sms\SmsGatewayInterface;
use Illuminate\Support\Facades\Log;

class LogSmsDriver implements SmsGatewayInterface
{
    public function send(string $phone, string $message, ?string $senderId = null): array
    {
        $id = 'LOG-' . strtoupper(uniqid());

        Log::info("📨 [SMS Simulated Dispatch via LogDriver]", [
            'to'        => $phone,
            'message'   => $message,
            'sender_id' => $senderId ?? config('sms.default_sender_id', 'SoloPay'),
            'mock_id'   => $id,
        ]);

        return [
            'success'    => true,
            'provider'   => 'log',
            'message_id' => $id,
            'error'      => null,
            'raw'        => ['status' => 'logged', 'timestamp' => now()->toIso8601String()],
        ];
    }
}
