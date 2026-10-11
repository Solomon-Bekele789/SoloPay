<?php

namespace App\Services\Sms\Drivers;

use App\Services\Sms\SmsGatewayInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class AfricasTalkingSmsDriver implements SmsGatewayInterface
{
    private string $username;
    private string $apiKey;
    private ?string $defaultFrom;

    public function __construct(string $username, string $apiKey, ?string $defaultFrom = null)
    {
        $this->username    = $username;
        $this->apiKey      = $apiKey;
        $this->defaultFrom = $defaultFrom;
    }

    public function send(string $phone, string $message, ?string $senderId = null): array
    {
        $formattedPhone = $this->formatEthiopianPhone($phone);
        $from = $senderId ?? $this->defaultFrom;

        $endpoint = ($this->username === 'sandbox')
            ? 'https://api.sandbox.africastalking.com/version1/messaging'
            : 'https://api.africastalking.com/version1/messaging';

        try {
            $payload = [
                'username' => $this->username,
                'to'       => $formattedPhone,
                'message'  => $message,
            ];

            // In sandbox, custom Alphanumeric Sender IDs are only sent if configured
            if (!empty($from) && $this->username !== 'sandbox') {
                $payload['from'] = $from;
            }

            $response = Http::asForm()
                ->withHeaders([
                    'apiKey' => $this->apiKey,
                    'Accept' => 'application/json',
                ])
                ->timeout(15)
                ->post($endpoint, $payload);

            if ($response->successful()) {
                $data = $response->json();
                $recipients = $data['SMSMessageData']['Recipients'] ?? [];
                $first = $recipients[0] ?? null;

                $status = $first['status'] ?? 'Success';
                $messageId = $first['messageId'] ?? null;
                $isSuccess = in_array(strtolower($status), ['success', 'sent']);

                return [
                    'success'    => $isSuccess,
                    'provider'   => 'africas_talking',
                    'message_id' => $messageId,
                    'error'      => $isSuccess ? null : ($first['status'] ?? 'Delivery failed'),
                    'raw'        => $data,
                ];
            }

            Log::error("Africa's Talking SMS failed HTTP response", [
                'status' => $response->status(),
                'body'   => $response->body(),
            ]);

            return [
                'success'    => false,
                'provider'   => 'africas_talking',
                'message_id' => null,
                'error'      => "HTTP {$response->status()}: " . $response->body(),
                'raw'        => $response->json() ?? $response->body(),
            ];

        } catch (\Throwable $e) {
            Log::error("Africa's Talking SMS Exception", ['error' => $e->getMessage()]);

            return [
                'success'    => false,
                'provider'   => 'africas_talking',
                'message_id' => null,
                'error'      => $e->getMessage(),
                'raw'        => null,
            ];
        }
    }

    /**
     * Normalize Ethiopian phone numbers to international format +251...
     */
    private function formatEthiopianPhone(string $phone): string
    {
        $clean = preg_replace('/[^\d+]/', '', trim($phone));

        // 09xxxxxxxx or 07xxxxxxxx -> +2519xxxxxxxx
        if (str_starts_with($clean, '09') || str_starts_with($clean, '07')) {
            return '+251' . substr($clean, 1);
        }

        // 9xxxxxxxx or 7xxxxxxxx -> +2519xxxxxxxx
        if ((str_starts_with($clean, '9') || str_starts_with($clean, '7')) && strlen($clean) === 9) {
            return '+251' . $clean;
        }

        // 2519xxxxxxxx -> +2519xxxxxxxx
        if (str_starts_with($clean, '251')) {
            return '+' . $clean;
        }

        return $clean;
    }
}
