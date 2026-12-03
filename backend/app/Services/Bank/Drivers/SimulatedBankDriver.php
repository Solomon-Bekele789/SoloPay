<?php

namespace App\Services\Bank\Drivers;

use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Services\Bank\BankGatewayInterface;
use Illuminate\Support\Str;

class SimulatedBankDriver implements BankGatewayInterface
{
    public function transfer(SalaryRecord $record, PayrollBatch $batch): array
    {
        $reference = 'PAY-' . strtoupper(Str::random(8));

        return [
            'success'   => true,
            'provider'  => 'simulated',
            'reference' => $reference,
            'status'    => 'simulated',
            'raw'       => [
                'stub'       => true,
                'batch_id'   => $batch->id,
                'month'      => $batch->month,
                'message'    => 'Simulated transfer — configure BANK_DRIVER for live bank integration',
                'timestamp'  => now()->toIso8601String(),
            ],
            'error'     => null,
        ];
    }
}
