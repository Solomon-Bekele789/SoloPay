<?php

namespace App\Http\Controllers;

use App\Jobs\SendSalaryDisbursementSms;
use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Models\TransactionLog;
use App\Models\SmsLog;
use App\Services\AuditLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;

class BankController extends Controller
{
    // Bank officer views all submitted payrolls
    public function pendingPayrolls()
    {
        $batches = PayrollBatch::where('status', 'submitted')
            ->with('company', 'salaryRecords.employee')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($batches);
    }

    // Bank officer views processed and rejected payroll batches
    public function payrollHistory()
    {
        $batches = PayrollBatch::whereIn('status', ['processed', 'bank_rejected'])
            ->with('company', 'salaryRecords.employee')
            ->orderBy('updated_at', 'desc')
            ->get();

        return response()->json($batches);
    }

    // Bank officer approves and processes payroll
    public function approvePayroll(Request $request, PayrollBatch $payrollBatch)
    {
        if ($payrollBatch->status !== 'submitted') {
            return response()->json([
                'message' => 'This payroll is not in submitted status',
            ], 422);
        }

        DB::beginTransaction();

        try {
            // Update batch status
            $payrollBatch->update([
                'status'          => 'processed',
                'processed_at'    => now(),
                'bank_reference'  => 'TXN-' . strtoupper(Str::random(10)),
            ]);

            // Process each salary record
            foreach ($payrollBatch->salaryRecords as $record) {
                // STUB: Simulate bank transfer
                // TODO: Replace with real CBE / Awash Bank API call
                $reference = 'PAY-' . strtoupper(Str::random(8));

                TransactionLog::create([
                    'salary_record_id' => $record->id,
                    'reference'        => $reference,
                    'amount'           => $record->net_salary,
                    'from_account'     => $payrollBatch->company->bank_account_number,
                    'to_account'       => $record->employee->bank_account_number,
                    'status'           => 'simulated',
                    'bank_response'    => [
                        'stub'      => true,
                        'message'   => 'Simulated transfer — real bank API plugged in later',
                        'timestamp' => now()->toIso8601String(),
                    ],
                    'processed_at'     => now(),
                ]);

                $record->update([
                    'payment_status'          => 'paid',
                    'transaction_reference'   => $reference,
                ]);

                // Record SMS notification log and dispatch background delivery job
                $sms = SmsLog::create([
                    'phone'    => $record->employee->phone,
                    'message'  => "Dear {$record->employee->full_name}, your salary of ETB " .
                                  number_format($record->net_salary, 2) .
                                  " has been deposited to your account. Ref: {$reference}. - SoloPay",
                    'status'   => 'pending',
                    'provider' => config('sms.default', 'log'),
                ]);

                // Dispatch asynchronous delivery job (retries, logging, non-blocking)
                SendSalaryDisbursementSms::dispatch($sms->id);
            }

            // Record audit trail
            AuditLogger::log(
                userId: $request->user()->id,
                action: 'approve_payroll_batch',
                model: PayrollBatch::class,
                modelId: $payrollBatch->id,
                old: ['status' => 'submitted'],
                new: ['status' => 'processed', 'bank_reference' => $payrollBatch->bank_reference]
            );

            DB::commit();

            return response()->json([
                'message' => 'Payroll approved and processed successfully',
                'batch'   => $payrollBatch->fresh()->load('salaryRecords.employee'),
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
                'file'    => $e->getFile(),
                'line'    => $e->getLine(),
            ], 500);
        }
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
