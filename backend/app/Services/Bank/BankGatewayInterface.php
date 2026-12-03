<?php

namespace App\Services\Bank;

use App\Models\PayrollBatch;
use App\Models\SalaryRecord;

interface BankGatewayInterface
{
    /**
     * Execute a salary transfer for a single salary record within a batch.
     *
     * @return array{
     *     success: bool,
     *     provider: string,
     *     reference: string,
     *     status: string,
     *     raw: array,
     *     error: string|null
     * }
     */
    public function transfer(SalaryRecord $record, PayrollBatch $batch): array;
}
