<?php

namespace App\Services\Sms\Drivers;

use App\Services\Sms\SmsGatewayInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class AfroMessageSmsDriver implements SmsGatewayInterface
{
    private string $token;
    private ?string $senderId;

    public function __construct(string $token, ?string $senderId = null)
    {
        $this->token    = $token;
        $this->senderId = $senderId;
    }

    public function send(string $phone, string $message, ?string $senderId = null): array
    {
        $formattedPhone = $this->formatEthiopianPhone($phone);
        $from = $senderId ?? $this->senderId;

        try {
            $payload = [
                'to'      => $formattedPhone,
                'message' => $message,
            ];

            if (!empty($from)) {
                $payload['from'] = $from;
            }

            $response = Http::withToken($this->token)
                ->acceptJson()
                ->timeout(15)
                ->get('https://api.afromessage.com/api/send', $payload);

            if ($response->successful()) {
                $data = $response->json();
                $acknowledge = $data['acknowledge'] ?? null;
                $isSuccess = $acknowledge === 'success';

                return [
                    'success'    => $isSuccess,
                    'provider'   => 'afromessage',
                    'message_id' => $data['response']['id'] ?? null,
                    'error'      => $isSuccess ? null : ($data['response']['errors'][0] ?? 'AfroMessage dispatch failed'),
                    'raw'        => $data,
                ];
            }

            Log::error("AfroMessage SMS error response", [
                'status' => $response->status(),
                'body'   => $response->body(),
            ]);

            return [
                'success'    => false,
                'provider'   => 'afromessage',
                'message_id' => null,
                'error'      => "HTTP {$response->status()}: " . $response->body(),
                'raw'        => $response->json() ?? $response->body(),
            ];

        } catch (\Throwable $e) {
            Log::error("AfroMessage SMS Exception", ['error' => $e->getMessage()]);

            return [
                'success'    => false,
                'provider'   => 'afromessage',
                'message_id' => null,
                'error'      => $e->getMessage(),
                'raw'        => null,
            ];
        }
    }

    private function formatEthiopianPhone(string $phone): string
    {
        $clean = preg_replace('/[^\d+]/', '', trim($phone));

        if (str_starts_with($clean, '09') || str_starts_with($clean, '07')) {
            return '+251' . substr($clean, 1);
        }

        if ((str_starts_with($clean, '9') || str_starts_with($clean, '7')) && strlen($clean) === 9) {
            return '+251' . $clean;
        }

        if (str_starts_with($clean, '251')) {
            return '+' . $clean;
        }

        return $clean;
    }
}
