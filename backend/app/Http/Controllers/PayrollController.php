<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Services\AuditLogger;
use App\Services\PayrollCalculator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PayrollController extends Controller
{
    public function __construct(
        private PayrollCalculator $calculator
    ) {}

    // HR previews payroll before submitting
    public function preview(Request $request)
    {
        $companyId = $request->user()->company_id;

        if ($request->filled('company_id') && (int) $request->input('company_id') !== (int) $companyId) {
            return response()->json([
                'message' => 'Forbidden. You can only preview payroll for your own company.',
            ], 403);
        }

        $request->validate([
            'adjustments' => 'nullable|array',
            'adjustments.*.employee_id' => [
                'required_with:adjustments',
                'integer',
                Rule::exists('employees', 'id')->where(fn ($q) => $q->where('company_id', $companyId)->where('status', 'active')),
            ],
            'adjustments.*.overtime_pay' => 'nullable|numeric|min:0',
            'adjustments.*.bonus' => 'nullable|numeric|min:0',
            'adjustments.*.advance_deduction' => 'nullable|numeric|min:0',
            'adjustments.*.unpaid_leave_deduction' => 'nullable|numeric|min:0',
        ]);

        $adjustments = collect($request->input('adjustments', []))->keyBy('employee_id');

        $employees = Employee::where('company_id', $companyId)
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
                'has_negative_net' => $calc['net_salary'] < 0,
                ...$calc,
            ];
        });

        return response()->json([
            'employees'        => $preview,
            'total_gross'      => $preview->sum('gross_salary'),
            'total_tax'        => $preview->sum('income_tax'),
            'total_pension'    => $preview->sum('employee_pension'),
            'total_net'        => $preview->sum('net_salary'),
            'has_negative_net' => $preview->contains('has_negative_net', true),
        ]);
    }

    // HR submits payroll
    public function submit(Request $request)
    {
        $companyId = $request->user()->company_id;

        if ($request->filled('company_id') && (int) $request->input('company_id') !== (int) $companyId) {
            return response()->json([
                'message' => 'Forbidden. You can only submit payroll for your own company.',
            ], 403);
        }

        $request->validate([
            // Month must be in YYYY-MM format for reliable deduplication
            // e.g. "2026-05" not "May 2026" (locale-dependent string)
            'month'      => ['required', 'string', 'regex:~^\d{4}-(0[1-9]|1[0-2])$~'],
            'adjustments' => 'nullable|array',
            'adjustments.*.employee_id' => [
                'required_with:adjustments',
                'integer',
                Rule::exists('employees', 'id')->where(fn ($q) => $q->where('company_id', $companyId)->where('status', 'active')),
            ],
            'adjustments.*.overtime_pay' => 'nullable|numeric|min:0',
            'adjustments.*.bonus' => 'nullable|numeric|min:0',
            'adjustments.*.advance_deduction' => 'nullable|numeric|min:0',
            'adjustments.*.unpaid_leave_deduction' => 'nullable|numeric|min:0',
        ]);

        $adjustments = collect($request->input('adjustments', []))->keyBy('employee_id');

        // ── Duplicate check ──────────────────────────────────────────
        // Unique constraint on (company_id, month) allows one batch per month.
        // An existing draft batch is seamlessly promoted to submitted.
        $existing = PayrollBatch::where('company_id', $companyId)
            ->where('month', $request->month)
            ->first();

        if ($existing && $existing->status !== 'draft') {
            $label = \Carbon\Carbon::createFromFormat('Y-m', $request->month)->format('F Y');
            $message = $existing->status === 'bank_rejected'
                ? "Payroll for {$label} was rejected by the bank. Please use the Resubmit action on the existing batch."
                : "Payroll for {$label} has already been submitted (status: {$existing->status}). You cannot submit the same month twice.";

            return response()->json([
                'message'           => $message,
                'existing_batch_id' => $existing->id,
                'existing_status'   => $existing->status,
            ], 422);
        }

        $employees = Employee::where('company_id', $companyId)
            ->where('status', 'active')
            ->get();

        if ($employees->isEmpty()) {
            return response()->json([
                'message' => 'Cannot submit payroll because your company has no active employees.',
            ], 422);
        }

        $calculated = $this->buildBatchRecords($employees, $adjustments);

        if (!empty($calculated['negative_employees'])) {
            return response()->json([
                'message' => 'Deductions exceed earnings for: ' . implode(', ', $calculated['negative_employees']) . '. Net salary cannot be negative.',
            ], 422);
        }

        DB::beginTransaction();

        try {
            if ($existing && $existing->status === 'draft') {
                $existing->salaryRecords()->delete();
                $existing->update([
                    'total_gross'   => $calculated['total_gross'],
                    'total_tax'     => $calculated['total_tax'],
                    'total_pension' => $calculated['total_pension'],
                    'total_net'     => $calculated['total_net'],
                    'status'        => 'submitted',
                    'submitted_by'  => $request->user()->id,
                    'submitted_at'  => now(),
                ]);
                $batch = $existing;
            } else {
                $batch = PayrollBatch::create([
                    'company_id'    => $companyId,
                    'month'         => $request->month,
                    'total_gross'   => $calculated['total_gross'],
                    'total_tax'     => $calculated['total_tax'],
                    'total_pension' => $calculated['total_pension'],
                    'total_net'     => $calculated['total_net'],
                    'status'        => 'submitted',
                    'submitted_by'  => $request->user()->id,
                    'submitted_at'  => now(),
                ]);
            }

            foreach ($calculated['records'] as $record) {
                $batch->salaryRecords()->create($record);
            }

            AuditLogger::log(
                userId: $request->user()->id,
                action: 'submit_payroll_batch',
                model: PayrollBatch::class,
                modelId: $batch->id,
                old: $existing ? ['status' => 'draft'] : null,
                new: [
                    'company_id'   => $companyId,
                    'month'        => $request->month,
                    'total_gross'  => $calculated['total_gross'],
                    'total_net'    => $calculated['total_net'],
                    'status'       => 'submitted',
                ]
            );

            DB::commit();

            return response()->json([
                'message' => 'Payroll submitted successfully',
                'batch'   => $batch->fresh()->load('salaryRecords.employee'),
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Payroll submission failed',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Save or overwrite a draft payroll batch for a month.
     */
    public function saveDraft(Request $request)
    {
        $companyId = $request->user()->company_id;

        if ($request->filled('company_id') && (int) $request->input('company_id') !== (int) $companyId) {
            return response()->json([
                'message' => 'Forbidden. You can only save payroll drafts for your own company.',
            ], 403);
        }

        $request->validate([
            'month'      => ['required', 'string', 'regex:~^\d{4}-(0[1-9]|1[0-2])$~'],
            'adjustments' => 'nullable|array',
            'adjustments.*.employee_id' => [
                'required_with:adjustments',
                'integer',
                Rule::exists('employees', 'id')->where(fn ($q) => $q->where('company_id', $companyId)->where('status', 'active')),
            ],
            'adjustments.*.overtime_pay' => 'nullable|numeric|min:0',
            'adjustments.*.bonus' => 'nullable|numeric|min:0',
            'adjustments.*.advance_deduction' => 'nullable|numeric|min:0',
            'adjustments.*.unpaid_leave_deduction' => 'nullable|numeric|min:0',
        ]);

        $existing = PayrollBatch::where('company_id', $companyId)
            ->where('month', $request->month)
            ->first();

        if ($existing && $existing->status !== 'draft') {
            return response()->json([
                'message' => "Cannot save draft for {$request->month}: a batch already exists with status '{$existing->status}'.",
            ], 422);
        }

        $employees = Employee::where('company_id', $companyId)
            ->where('status', 'active')
            ->get();

        if ($employees->isEmpty()) {
            return response()->json([
                'message' => 'Cannot save payroll draft because your company has no active employees.',
            ], 422);
        }

        $adjustments = collect($request->input('adjustments', []))->keyBy('employee_id');
        $calculated  = $this->buildBatchRecords($employees, $adjustments);

        if (!empty($calculated['negative_employees'])) {
            return response()->json([
                'message' => 'Deductions exceed earnings for: ' . implode(', ', $calculated['negative_employees']) . '. Net salary cannot be negative.',
            ], 422);
        }

        DB::beginTransaction();

        try {
            if ($existing) {
                $existing->salaryRecords()->delete();
                $existing->update([
                    'total_gross'   => $calculated['total_gross'],
                    'total_tax'     => $calculated['total_tax'],
                    'total_pension' => $calculated['total_pension'],
                    'total_net'     => $calculated['total_net'],
                ]);
                $batch = $existing;
            } else {
                $batch = PayrollBatch::create([
                    'company_id'    => $companyId,
                    'month'         => $request->month,
                    'total_gross'   => $calculated['total_gross'],
                    'total_tax'     => $calculated['total_tax'],
                    'total_pension' => $calculated['total_pension'],
                    'total_net'     => $calculated['total_net'],
                    'status'        => 'draft',
                ]);
            }

            foreach ($calculated['records'] as $record) {
                $batch->salaryRecords()->create($record);
            }

            AuditLogger::log(
                userId: $request->user()->id,
                action: 'save_payroll_draft',
                model: PayrollBatch::class,
                modelId: $batch->id,
                old: null,
                new: ['month' => $request->month, 'status' => 'draft', 'total_net' => $calculated['total_net']]
            );

            DB::commit();

            return response()->json([
                'message' => 'Payroll draft saved successfully.',
                'batch'   => $batch->fresh()->load('salaryRecords.employee'),
            ], $existing ? 200 : 201);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Saving payroll draft failed',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update an existing draft payroll batch.
     */
    public function updateDraft(Request $request, PayrollBatch $payrollBatch)
    {
        if ($payrollBatch->company_id !== $request->user()->company_id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        if ($payrollBatch->status !== 'draft') {
            return response()->json([
                'message' => 'Only draft payroll batches can be updated.',
            ], 422);
        }

        $companyId = $payrollBatch->company_id;

        $request->validate([
            'month'      => ['sometimes', 'required', 'string', 'regex:~^\d{4}-(0[1-9]|1[0-2])$~'],
            'adjustments' => 'nullable|array',
            'adjustments.*.employee_id' => [
                'required_with:adjustments',
                'integer',
                Rule::exists('employees', 'id')->where(fn ($q) => $q->where('company_id', $companyId)->where('status', 'active')),
            ],
            'adjustments.*.overtime_pay' => 'nullable|numeric|min:0',
            'adjustments.*.bonus' => 'nullable|numeric|min:0',
            'adjustments.*.advance_deduction' => 'nullable|numeric|min:0',
            'adjustments.*.unpaid_leave_deduction' => 'nullable|numeric|min:0',
        ]);

        $targetMonth = $request->input('month', $payrollBatch->month);
        if ($targetMonth !== $payrollBatch->month) {
            $conflict = PayrollBatch::where('company_id', $companyId)
                ->where('month', $targetMonth)
                ->where('id', '!=', $payrollBatch->id)
                ->exists();
            if ($conflict) {
                return response()->json([
                    'message' => "Another payroll batch already exists for {$targetMonth}.",
                ], 422);
            }
        }

        $employees = Employee::where('company_id', $companyId)
            ->where('status', 'active')
            ->get();

        if ($employees->isEmpty()) {
            return response()->json([
                'message' => 'Cannot update payroll draft because your company has no active employees.',
            ], 422);
        }

        $adjustments = collect($request->input('adjustments', []))->keyBy('employee_id');
        $calculated  = $this->buildBatchRecords($employees, $adjustments);

        if (!empty($calculated['negative_employees'])) {
            return response()->json([
                'message' => 'Deductions exceed earnings for: ' . implode(', ', $calculated['negative_employees']) . '. Net salary cannot be negative.',
            ], 422);
        }

        DB::beginTransaction();

        try {
            $payrollBatch->salaryRecords()->delete();
            $payrollBatch->update([
                'month'         => $targetMonth,
                'total_gross'   => $calculated['total_gross'],
                'total_tax'     => $calculated['total_tax'],
                'total_pension' => $calculated['total_pension'],
                'total_net'     => $calculated['total_net'],
            ]);

            foreach ($calculated['records'] as $record) {
                $payrollBatch->salaryRecords()->create($record);
            }

            AuditLogger::log(
                userId: $request->user()->id,
                action: 'update_payroll_draft',
                model: PayrollBatch::class,
                modelId: $payrollBatch->id,
                old: null,
                new: ['month' => $targetMonth, 'total_net' => $calculated['total_net']]
            );

            DB::commit();

            return response()->json([
                'message' => 'Payroll draft updated successfully.',
                'batch'   => $payrollBatch->fresh()->load('salaryRecords.employee'),
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'message' => 'Updating payroll draft failed',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Delete a draft payroll batch.
     */
    public function deleteDraft(Request $request, PayrollBatch $payrollBatch)
    {
        if ($payrollBatch->company_id !== $request->user()->company_id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        if ($payrollBatch->status !== 'draft') {
            return response()->json([
                'message' => 'Only draft payroll batches can be deleted.',
            ], 422);
        }

        $month = $payrollBatch->month;
        $id    = $payrollBatch->id;
        $payrollBatch->delete();

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'delete_payroll_draft',
            model: PayrollBatch::class,
            modelId: $id,
            old: ['month' => $month, 'status' => 'draft'],
            new: null
        );

        return response()->json([
            'message' => "Draft payroll for {$month} deleted.",
        ]);
    }

    // Get paginated payroll batches for the authenticated HR's company
    public function index(Request $request)
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = PayrollBatch::where('company_id', $request->user()->company_id)
            ->orderBy('created_at', 'desc');

        if ($status = $request->input('status')) {
            if (in_array($status, ['draft', 'submitted', 'bank_approved', 'bank_rejected', 'processed'], true)) {
                $query->where('status', $status);
            }
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('month', 'like', "%{$search}%")
                  ->orWhere('bank_reference', 'like', "%{$search}%");
            });
        }

        return response()->json($query->paginate($perPage));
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
     * Resubmit a rejected payroll batch.
     *
     * Accepts optional `adjustments`; when omitted, preserves existing
     * variable adjustments from the rejected batch's salary records.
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

        $companyId = $payrollBatch->company_id;

        $request->validate([
            'adjustments' => 'nullable|array',
            'adjustments.*.employee_id' => [
                'required_with:adjustments',
                'integer',
                Rule::exists('employees', 'id')->where(fn ($q) => $q->where('company_id', $companyId)->where('status', 'active')),
            ],
            'adjustments.*.overtime_pay' => 'nullable|numeric|min:0',
            'adjustments.*.bonus' => 'nullable|numeric|min:0',
            'adjustments.*.advance_deduction' => 'nullable|numeric|min:0',
            'adjustments.*.unpaid_leave_deduction' => 'nullable|numeric|min:0',
        ]);

        $employees = Employee::where('company_id', $companyId)
            ->where('status', 'active')
            ->get();

        if ($employees->isEmpty()) {
            return response()->json([
                'message' => 'Cannot resubmit payroll because your company has no active employees.',
            ], 422);
        }

        if ($request->has('adjustments')) {
            $adjustments = collect($request->input('adjustments', []))->keyBy('employee_id');
        } else {
            // Preserve prior variable pay adjustments per employee
            $adjustments = $payrollBatch->salaryRecords()
                ->get(['employee_id', 'overtime_pay', 'bonus', 'advance_deduction', 'unpaid_leave_deduction'])
                ->keyBy('employee_id')
                ->map(fn ($r) => [
                    'overtime_pay'           => (float) $r->overtime_pay,
                    'bonus'                  => (float) $r->bonus,
                    'advance_deduction'      => (float) $r->advance_deduction,
                    'unpaid_leave_deduction' => (float) $r->unpaid_leave_deduction,
                ]);
        }

        $calculated = $this->buildBatchRecords($employees, $adjustments);

        if (!empty($calculated['negative_employees'])) {
            return response()->json([
                'message' => 'Deductions exceed earnings for: ' . implode(', ', $calculated['negative_employees']) . '. Net salary cannot be negative.',
            ], 422);
        }

        DB::beginTransaction();

        try {
            // Delete old salary records and replace with fresh calculations
            $payrollBatch->salaryRecords()->delete();

            // Reset batch to submitted with updated totals and clear rejection
            $payrollBatch->update([
                'status'           => 'submitted',
                'total_gross'      => $calculated['total_gross'],
                'total_tax'        => $calculated['total_tax'],
                'total_pension'    => $calculated['total_pension'],
                'total_net'        => $calculated['total_net'],
                'rejection_reason' => null,
                'submitted_by'     => $request->user()->id,
                'submitted_at'     => now(),
            ]);

            foreach ($calculated['records'] as $record) {
                $payrollBatch->salaryRecords()->create($record);
            }

            AuditLogger::log(
                userId: $request->user()->id,
                action: 'resubmit_payroll_batch',
                model: PayrollBatch::class,
                modelId: $payrollBatch->id,
                old: ['status' => 'bank_rejected'],
                new: [
                    'status'      => 'submitted',
                    'total_gross' => $calculated['total_gross'],
                    'total_net'   => $calculated['total_net'],
                ]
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

    /**
     * Build salary records and batch totals for a collection of employees.
     */
    private function buildBatchRecords($employees, $adjustments): array
    {
        $records           = [];
        $negativeEmployees = [];
        $totalGross        = 0;
        $totalTax          = 0;
        $totalPension      = 0;
        $totalNet          = 0;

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

            if ($calc['net_salary'] < 0) {
                $negativeEmployees[] = $employee->full_name;
            }

            $totalGross   += $calc['gross_salary'];
            $totalTax     += $calc['income_tax'];
            $totalPension += $calc['employee_pension'];
            $totalNet     += $calc['net_salary'];

            $records[] = [
                'employee_id'            => $employee->id,
                'basic_salary'           => $employee->basic_salary,
                'transport_allowance'    => $employee->transport_allowance,
                'housing_allowance'      => $employee->housing_allowance,
                'position_allowance'     => $employee->position_allowance,
                'overtime_pay'           => $calc['overtime_pay'],
                'bonus'                  => $calc['bonus'],
                'advance_deduction'      => $calc['advance_deduction'],
                'unpaid_leave_deduction' => $calc['unpaid_leave_deduction'],
                'gross_salary'           => $calc['gross_salary'],
                'taxable_income'         => $calc['taxable_income'],
                'income_tax'             => $calc['income_tax'],
                'employee_pension'       => $calc['employee_pension'],
                'employer_pension'       => $calc['employer_pension'],
                'total_deductions'       => $calc['total_deductions'],
                'net_salary'             => $calc['net_salary'],
            ];
        }

        return [
            'records'            => $records,
            'total_gross'        => round($totalGross, 2),
            'total_tax'          => round($totalTax, 2),
            'total_pension'      => round($totalPension, 2),
            'total_net'          => round($totalNet, 2),
            'negative_employees' => $negativeEmployees,
        ];
    }
}
