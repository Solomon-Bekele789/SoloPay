<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Services\AuditLogger;
use App\Services\PayrollCalculator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PayrollController extends Controller
{
    public function __construct(
        private PayrollCalculator $calculator
    ) {}

    // HR previews payroll before submitting
    public function preview(Request $request)
    {
        $request->validate([
            'company_id' => 'required|exists:companies,id',
            'adjustments' => 'nullable|array',
            'adjustments.*.employee_id' => 'required_with:adjustments|integer|exists:employees,id',
            'adjustments.*.overtime_pay' => 'nullable|numeric|min:0',
            'adjustments.*.bonus' => 'nullable|numeric|min:0',
            'adjustments.*.advance_deduction' => 'nullable|numeric|min:0',
            'adjustments.*.unpaid_leave_deduction' => 'nullable|numeric|min:0',
        ]);

        $adjustments = collect($request->input('adjustments', []))->keyBy('employee_id');

        $employees = Employee::where('company_id', $request->company_id)
            ->where('status', 'active')
            ->get();

        $preview = $employees->map(function ($employee) use ($adjustments) {
            $adjustment = $adjustments->get($employee->id, []);

            $calc = $this->calculator->calculate(
                $employee->basic_salary,
                $employee->transport_allowance,
                $employee->housing_allowance,
                $employee->position_allowance,
                $adjustment['overtime_pay'] ?? 0,
                $adjustment['bonus'] ?? 0,
                $adjustment['advance_deduction'] ?? 0,
                $adjustment['unpaid_leave_deduction'] ?? 0,
            );

            return [
                'employee_id'   => $employee->id,
                'full_name'     => $employee->full_name,
                'bank_account'  => $employee->bank_account_number,
                'bank_name'     => $employee->bank_name,
                'adjustments'   => [
                    'overtime_pay' => round($adjustment['overtime_pay'] ?? 0, 2),
                    'bonus' => round($adjustment['bonus'] ?? 0, 2),
                    'advance_deduction' => round($adjustment['advance_deduction'] ?? 0, 2),
                    'unpaid_leave_deduction' => round($adjustment['unpaid_leave_deduction'] ?? 0, 2),
                ],
                ...$calc,
            ];
        });

        return response()->json([
            'employees'    => $preview,
            'total_gross'  => $preview->sum('gross_salary'),
            'total_tax'    => $preview->sum('income_tax'),
            'total_pension'=> $preview->sum('employee_pension'),
            'total_net'    => $preview->sum('net_salary'),
        ]);
    }

    // HR submits payroll
    public function submit(Request $request)
    {
        $request->validate([
            'company_id' => 'required|exists:companies,id',
            // Month must be in YYYY-MM format for reliable deduplication
            // e.g. "2026-05" not "May 2026" (locale-dependent string)
            'month'      => ['required', 'string', 'regex:~^\d{4}-(0[1-9]|1[0-2])$~'],
            'adjustments' => 'nullable|array',
            'adjustments.*.employee_id' => 'required_with:adjustments|integer|exists:employees,id',
            'adjustments.*.overtime_pay' => 'nullable|numeric|min:0',
            'adjustments.*.bonus' => 'nullable|numeric|min:0',
            'adjustments.*.advance_deduction' => 'nullable|numeric|min:0',
            'adjustments.*.unpaid_leave_deduction' => 'nullable|numeric|min:0',
        ]);

        $adjustments = collect($request->input('adjustments', []))->keyBy('employee_id');

        // ── Duplicate check (fix 3.2) ────────────────────────────────
        // Prevent submitting payroll for a month that already has a batch
        // in any non-rejected status. Rejected batches can be resubmitted.
        $existing = PayrollBatch::where('company_id', $request->company_id)
            ->where('month', $request->month)
            ->whereNotIn('status', ['bank_rejected'])
            ->first();

        if ($existing) {
            $label = \Carbon\Carbon::createFromFormat('Y-m', $request->month)->format('F Y');
            return response()->json([
                'message' => "Payroll for {$label} has already been submitted (status: {$existing->status}). "
                           . 'You cannot submit the same month twice. '
                           . 'If it was rejected, you may resubmit.',
                'existing_batch_id' => $existing->id,
                'existing_status'   => $existing->status,
            ], 422);
        }

        DB::beginTransaction();

        try {
            $employees = Employee::where('company_id', $request->company_id)
                ->where('status', 'active')
                ->get();

            $records    = [];
            $totalGross = 0;
            $totalTax   = 0;
            $totalPension = 0;
            $totalNet   = 0;

            foreach ($employees as $employee) {
                $adjustment = $adjustments->get($employee->id, []);

                $calc = $this->calculator->calculate(
                    $employee->basic_salary,
                    $employee->transport_allowance,
                    $employee->housing_allowance,
                    $employee->position_allowance,
                    $adjustment['overtime_pay'] ?? 0,
                    $adjustment['bonus'] ?? 0,
                    $adjustment['advance_deduction'] ?? 0,
                    $adjustment['unpaid_leave_deduction'] ?? 0,
                );

                $totalGross   += $calc['gross_salary'];
                $totalTax     += $calc['income_tax'];
                $totalPension += $calc['employee_pension'];
                $totalNet     += $calc['net_salary'];

                $records[] = [
                    'employee_id'         => $employee->id,
                    'basic_salary'        => $employee->basic_salary,
                    'transport_allowance' => $employee->transport_allowance,
                    'housing_allowance'   => $employee->housing_allowance,
                    'position_allowance'  => $employee->position_allowance,
                    'overtime_pay'        => $calc['overtime_pay'],
                    'bonus'               => $calc['bonus'],
                    'advance_deduction'      => $calc['advance_deduction'],
                    'unpaid_leave_deduction' => $calc['unpaid_leave_deduction'],
                    'gross_salary'        => $calc['gross_salary'],
                    'taxable_income'      => $calc['taxable_income'],
                    'income_tax'          => $calc['income_tax'],
                    'employee_pension'    => $calc['employee_pension'],
                    'employer_pension'    => $calc['employer_pension'],
                    'total_deductions'    => $calc['total_deductions'],
                    'net_salary'          => $calc['net_salary'],
                ];
            }

            $batch = PayrollBatch::create([
                'company_id'   => $request->company_id,
                'month'        => $request->month,
                'total_gross'  => $totalGross,
                'total_tax'    => $totalTax,
                'total_pension' => $totalPension,
                'total_net'    => $totalNet,
                'status'       => 'submitted',
                'submitted_by' => $request->user()->id,
                'submitted_at' => now(),
            ]);

            foreach ($records as $record) {
                $batch->salaryRecords()->create($record);
            }

            AuditLogger::log(
                userId: $request->user()->id,
                action: 'submit_payroll_batch',
                model: PayrollBatch::class,
                modelId: $batch->id,
                old: null,
                new: [
                    'company_id'   => $request->company_id,
                    'month'        => $request->month,
                    'total_gross'  => $totalGross,
                    'total_net'    => $totalNet,
                    'status'       => 'submitted',
                ]
            );

            DB::commit();

            return response()->json([
                'message' => 'Payroll submitted successfully',
                'batch'   => $batch->load('salaryRecords.employee'),
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Payroll submission failed',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // Get all payroll batches for a company
    // Scoped to the authenticated user's company — never trust the query param
    public function index(Request $request)
    {
        $batches = PayrollBatch::where('company_id', $request->user()->company_id)
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($batches);
    }

    // Get single payroll batch with all records — scoped to authenticated HR's company
    public function show(Request $request, PayrollBatch $payrollBatch)
    {
        if ($payrollBatch->company_id !== $request->user()->company_id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        return response()->json(
            $payrollBatch->load('salaryRecords.employee')
        );
    }

    /**
     * Resubmit a rejected payroll batch (fix 3.3).
     *
     * When a bank officer rejects a payroll, the HR must be able to
     * resubmit it after investigating the issue. This endpoint:
     * - Only works on bank_rejected batches
     * - Verifies the batch belongs to the authenticated HR's company
     * - Deletes the old salary records and recalculates fresh ones
     * - Resets status back to 'submitted' so bank can review again
     */
    public function resubmit(Request $request, PayrollBatch $payrollBatch)
    {
        // Only rejected batches can be resubmitted
        if ($payrollBatch->status !== 'bank_rejected') {
            return response()->json([
                'message' => 'Only rejected payroll batches can be resubmitted. Current status: ' . $payrollBatch->status,
            ], 422);
        }

        // Verify ownership — HR can only resubmit their own company's payroll
        if ($payrollBatch->company_id !== $request->user()->company_id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        DB::beginTransaction();

        try {
            $employees = Employee::where('company_id', $payrollBatch->company_id)
                ->where('status', 'active')
                ->get();

            $records      = [];
            $totalGross   = 0;
            $totalTax     = 0;
            $totalPension = 0;
            $totalNet     = 0;

            foreach ($employees as $employee) {
                $calc = $this->calculator->calculate(
                    $employee->basic_salary,
                    $employee->transport_allowance,
                    $employee->housing_allowance,
                    $employee->position_allowance,
                );

                $totalGross   += $calc['gross_salary'];
                $totalTax     += $calc['income_tax'];
                $totalPension += $calc['employee_pension'];
                $totalNet     += $calc['net_salary'];

                $records[] = [
                    'employee_id'         => $employee->id,
                    'basic_salary'        => $employee->basic_salary,
                    'transport_allowance' => $employee->transport_allowance,
                    'housing_allowance'   => $employee->housing_allowance,
                    'position_allowance'  => $employee->position_allowance,
                    'overtime_pay'        => $calc['overtime_pay'],
                    'bonus'               => $calc['bonus'],
                    'advance_deduction'      => $calc['advance_deduction'],
                    'unpaid_leave_deduction' => $calc['unpaid_leave_deduction'],
                    'gross_salary'        => $calc['gross_salary'],
                    'taxable_income'      => $calc['taxable_income'],
                    'income_tax'          => $calc['income_tax'],
                    'employee_pension'    => $calc['employee_pension'],
                    'employer_pension'    => $calc['employer_pension'],
                    'total_deductions'    => $calc['total_deductions'],
                    'net_salary'          => $calc['net_salary'],
                ];
            }

            // Delete old salary records and replace with fresh calculations
            $payrollBatch->salaryRecords()->delete();

            // Reset batch to submitted with updated totals and clear rejection
            $payrollBatch->update([
                'status'           => 'submitted',
                'total_gross'      => $totalGross,
                'total_tax'        => $totalTax,
                'total_pension'    => $totalPension,
                'total_net'        => $totalNet,
                'rejection_reason' => null,
                'submitted_by'     => $request->user()->id,
                'submitted_at'     => now(),
            ]);

            foreach ($records as $record) {
                $payrollBatch->salaryRecords()->create($record);
            }

            AuditLogger::log(
                userId: $request->user()->id,
                action: 'resubmit_payroll_batch',
                model: PayrollBatch::class,
                modelId: $payrollBatch->id,
                old: ['status' => 'bank_rejected'],
                new: ['status' => 'submitted', 'total_gross' => $totalGross, 'total_net' => $totalNet]
            );

            DB::commit();

            return response()->json([
                'message' => 'Payroll resubmitted successfully. The bank will review it again.',
                'batch'   => $payrollBatch->fresh()->load('salaryRecords.employee'),
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Resubmission failed',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }
}
