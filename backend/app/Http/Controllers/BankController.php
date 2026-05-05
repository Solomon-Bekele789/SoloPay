<?php

namespace App\Http\Controllers;

use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Models\TransactionLog;
use App\Models\SmsLog;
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
                        'timestamp' => now(),
                    ],
                    'processed_at'     => now(),
                ]);

                $record->update([
                    'payment_status'          => 'paid',
                    'transaction_reference'   => $reference,
                ]);

                // STUB: SMS notification
                // TODO: Replace with Africa's Talking API
                SmsLog::create([
                    'phone'    => $record->employee->phone,
                    'message'  => "Dear {$record->employee->full_name}, your salary of ETB " .
                                  number_format($record->net_salary, 2) .
                                  " has been deposited to your account. Ref: {$reference}. - SoloPay",
                    'status'   => 'pending',
                    'provider' => 'stub',
                ]);
            }

            DB::commit();

            return response()->json([
                'message' => 'Payroll approved and processed successfully',
                'batch'   => $payrollBatch->fresh()->load('salaryRecords.employee'),
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Processing failed',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // Bank officer rejects payroll
    public function rejectPayroll(Request $request, PayrollBatch $payrollBatch)
    {
        $request->validate([
            'rejection_reason' => 'required|string',
        ]);

        $payrollBatch->update([
            'status'           => 'bank_rejected',
            'rejection_reason' => $request->rejection_reason,
        ]);

        return response()->json([
            'message' => 'Payroll rejected',
            'batch'   => $payrollBatch,
        ]);
    }
}
