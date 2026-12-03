<?php

namespace App\Services\Bank\Drivers;

use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Services\Bank\BankGatewayInterface;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class HttpBankApiDriver implements BankGatewayInterface
{
    public function __construct(
        private string $provider,
        private string $baseUrl,
        private string $apiKey,
        private string $clientId = '',
        private int $timeout = 20,
    ) {}

    public function transfer(SalaryRecord $record, PayrollBatch $batch): array
    {
        $clientReference = 'PAY-' . strtoupper(Str::random(8));

        if (empty($this->baseUrl) || empty($this->apiKey)) {
            return [
                'success'   => false,
                'provider'  => $this->provider,
                'reference' => $clientReference,
                'status'    => 'failed',
                'raw'       => [
                    'provider' => $this->provider,
                    'message'  => "Bank driver [{$this->provider}] credentials are not configured.",
                ],
                'error'     => "Bank driver [{$this->provider}] is not configured (missing base_url or api_key).",
            ];
        }

        try {
            $endpoint = rtrim($this->baseUrl, '/') . '/transfers';

            $response = Http::withToken($this->apiKey)
                ->withHeaders(array_filter([
                    'Accept'      => 'application/json',
                    'X-Client-Id' => $this->clientId ?: null,
                ]))
                ->timeout($this->timeout)
                ->post($endpoint, [
                    'reference'           => $clientReference,
                    'batch_reference'     => $batch->bank_reference,
                    'month'               => $batch->month,
                    'currency'            => config('payroll.default_currency', 'ETB'),
                    'amount'              => (float) $record->net_salary,
                    'from_account'        => $batch->company?->bank_account_number,
                    'to_account'          => $record->employee?->bank_account_number,
                    'beneficiary_name'    => $record->employee?->full_name,
                    'beneficiary_bank'    => $record->employee?->bank_name,
                    'narration'           => "Salary {$batch->month} - {$batch->company?->name}",
                ]);

            $body = $response->json() ?? ['raw_body' => $response->body()];

            if ($response->successful() && (($body['status'] ?? 'success') !== 'failed')) {
                return [
                    'success'   => true,
                    'provider'  => $this->provider,
                    'reference' => $body['reference'] ?? $clientReference,
                    'status'    => 'success',
                    'raw'       => $body,
                    'error'     => null,
                ];
            }

            $errorMessage = $body['message'] ?? "HTTP {$response->status()} transfer failure";

            Log::error("Bank transfer failed ({$this->provider})", [
                'salary_record_id' => $record->id,
                'status'           => $response->status(),
                'body'             => $body,
            ]);

            return [
                'success'   => false,
                'provider'  => $this->provider,
                'reference' => $clientReference,
                'status'    => 'failed',
                'raw'       => $body,
                'error'     => $errorMessage,
            ];
        } catch (\Throwable $e) {
            Log::error("Bank transfer exception ({$this->provider})", [
                'salary_record_id' => $record->id,
                'error'            => $e->getMessage(),
            ]);

            return [
                'success'   => false,
                'provider'  => $this->provider,
                'reference' => $clientReference,
                'status'    => 'failed',
                'raw'       => ['exception' => $e->getMessage()],
                'error'     => $e->getMessage(),
            ];
        }
    }
}
