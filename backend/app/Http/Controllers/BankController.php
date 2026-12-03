<?php

namespace App\Http\Controllers;

use App\Jobs\SendSalaryDisbursementSms;
use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Models\TransactionLog;
use App\Models\SmsLog;
use App\Services\AuditLogger;
use App\Services\Bank\BankManager;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;

class BankController extends Controller
{
    public function __construct(
        private BankManager $bankManager
    ) {}
    // Bank officer views all submitted payrolls (paginated + searchable)
    public function pendingPayrolls(Request $request)
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = PayrollBatch::where('status', 'submitted')
            ->with('company', 'salaryRecords.employee')
            ->orderBy('created_at', 'desc');

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('month', 'like', "%{$search}%")
                  ->orWhereHas('company', fn ($cq) => $cq->where('name', 'like', "%{$search}%"));
            });
        }

        return response()->json($query->paginate($perPage));
    }

    // Bank officer views processed and rejected payroll batches (paginated + filterable)
    public function payrollHistory(Request $request)
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = PayrollBatch::whereIn('status', ['processed', 'bank_rejected'])
            ->with('company', 'salaryRecords.employee')
            ->orderBy('updated_at', 'desc');

        if (in_array($request->input('status'), ['processed', 'bank_rejected'], true)) {
            $query->where('status', $request->input('status'));
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('month', 'like', "%{$search}%")
                  ->orWhere('bank_reference', 'like', "%{$search}%")
                  ->orWhereHas('company', fn ($cq) => $cq->where('name', 'like', "%{$search}%"));
            });
        }

        return response()->json($query->paginate($perPage));
    }

    // Bank officer approves and processes payroll
    public function approvePayroll(Request $request, PayrollBatch $payrollBatch)
    {
        if ($payrollBatch->status !== 'submitted') {
            return response()->json([
                'message' => 'This payroll is not in submitted status',
            ], 422);
        }

        $payrollBatch->load('company', 'salaryRecords.employee');

        DB::beginTransaction();

        try {
            // Update batch status
            $payrollBatch->update([
                'status'         => 'processed',
                'processed_at'   => now(),
                'bank_reference' => 'TXN-' . strtoupper(Str::random(10)),
            ]);

            $paidCount   = 0;
            $failedCount = 0;

            foreach ($payrollBatch->salaryRecords as $record) {
                $succeeded = $this->disburseSalaryRecord($record, $payrollBatch);
                if ($succeeded) {
                    $paidCount++;
                } else {
                    $failedCount++;
                }
            }

            // Record audit trail
            AuditLogger::log(
                userId: $request->user()->id,
                action: 'approve_payroll_batch',
                model: PayrollBatch::class,
                modelId: $payrollBatch->id,
                old: ['status' => 'submitted'],
                new: [
                    'status'         => 'processed',
                    'bank_reference' => $payrollBatch->bank_reference,
                    'paid_count'     => $paidCount,
                    'failed_count'   => $failedCount,
                ]
            );

            DB::commit();

            $message = $failedCount > 0
                ? "Payroll processed with {$paidCount} paid and {$failedCount} failed transfer(s). You can retry failed transfers."
                : 'Payroll approved and processed successfully';

            return response()->json([
                'message'      => $message,
                'paid_count'   => $paidCount,
                'failed_count' => $failedCount,
                'batch'        => $payrollBatch->fresh()->load('company', 'salaryRecords.employee'),
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            \Illuminate\Support\Facades\Log::error('Payroll approval failed', [
                'batch_id' => $payrollBatch->id,
                'error'    => $e->getMessage(),
                'file'     => $e->getFile(),
                'line'     => $e->getLine(),
                'trace'    => $e->getTraceAsString(),
            ]);
            return response()->json([
                'message' => 'Processing failed',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Retry only failed salary record transfers within a processed payroll batch.
     */
    public function retryFailedRecords(Request $request, PayrollBatch $payrollBatch)
    {
        if ($payrollBatch->status !== 'processed') {
            return response()->json([
                'message' => 'Only processed payroll batches can have failed transfers retried.',
            ], 422);
        }

        $payrollBatch->load('company', 'salaryRecords.employee');
        $failedRecords = $payrollBatch->salaryRecords->where('payment_status', 'failed');

        if ($failedRecords->isEmpty()) {
            return response()->json([
                'message' => 'There are no failed transfers to retry in this batch.',
            ], 422);
        }

        DB::beginTransaction();

        try {
            $retriedPaid   = 0;
            $retriedFailed = 0;

            foreach ($failedRecords as $record) {
                if ($this->disburseSalaryRecord($record, $payrollBatch)) {
                    $retriedPaid++;
                } else {
                    $retriedFailed++;
                }
            }

            AuditLogger::log(
                userId: $request->user()->id,
                action: 'retry_failed_transfers',
                model: PayrollBatch::class,
                modelId: $payrollBatch->id,
                old: ['failed_count' => $failedRecords->count()],
                new: ['retried_paid' => $retriedPaid, 'retried_failed' => $retriedFailed]
            );

            DB::commit();

            return response()->json([
                'message'        => "Retry completed: {$retriedPaid} succeeded, {$retriedFailed} still failed.",
                'retried_paid'   => $retriedPaid,
                'retried_failed' => $retriedFailed,
                'batch'          => $payrollBatch->fresh()->load('company', 'salaryRecords.employee'),
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Retry failed',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Execute bank transfer for a single salary record, log transaction, and queue SMS on success.
     */
    private function disburseSalaryRecord(SalaryRecord $record, PayrollBatch $payrollBatch): bool
    {
        $result    = $this->bankManager->transfer($record, $payrollBatch);
        $reference = $result['reference'];

        TransactionLog::create([
            'salary_record_id' => $record->id,
            'reference'        => $reference,
            'amount'           => $record->net_salary,
            'from_account'     => (string) ($payrollBatch->company?->bank_account_number ?? ''),
            'to_account'       => (string) ($record->employee?->bank_account_number ?? ''),
            'status'           => $result['status'],
            'bank_response'    => $result['raw'],
            'processed_at'     => now(),
        ]);

        if ($result['success']) {
            $record->update([
                'payment_status'        => 'paid',
                'transaction_reference' => $reference,
            ]);

            $sms = SmsLog::create([
                'phone'    => $record->employee->phone,
                'message'  => "Dear {$record->employee->full_name}, your salary of ETB " .
                              number_format($record->net_salary, 2) .
                              " has been deposited to your account. Ref: {$reference}. - SoloPay",
                'status'   => 'pending',
                'provider' => config('sms.default', 'log'),
            ]);

            SendSalaryDisbursementSms::dispatch($sms->id);

            return true;
        }

        $record->update([
            'payment_status'        => 'failed',
            'transaction_reference' => $reference,
        ]);

        return false;
    }

    // Bank officer rejects payroll
    public function rejectPayroll(Request $request, PayrollBatch $payrollBatch)
    {
        $request->validate([
            'rejection_reason' => 'required|string',
        ]);

        $oldStatus = $payrollBatch->status;

        $payrollBatch->update([
            'status'           => 'bank_rejected',
            'rejection_reason' => $request->rejection_reason,
        ]);

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'reject_payroll_batch',
            model: PayrollBatch::class,
            modelId: $payrollBatch->id,
            old: ['status' => $oldStatus],
            new: ['status' => 'bank_rejected', 'rejection_reason' => $request->rejection_reason]
        );

        return response()->json([
            'message' => 'Payroll rejected',
            'batch'   => $payrollBatch,
        ]);
    }
}
