<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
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
        ]);

        $employees = Employee::where('company_id', $request->company_id)
            ->where('status', 'active')
            ->get();

        $preview = $employees->map(function ($employee) {
            $calc = $this->calculator->calculate(
                $employee->basic_salary,
                $employee->transport_allowance,
                $employee->housing_allowance,
                $employee->position_allowance,
            );

            return [
                'employee_id'   => $employee->id,
                'full_name'     => $employee->full_name,
                'bank_account'  => $employee->bank_account_number,
                'bank_name'     => $employee->bank_name,
                ...$calc,
            ];
        });

        return response()->json([
            'employees'   => $preview,
            'total_gross' => $preview->sum('gross_salary'),
            'total_tax'   => $preview->sum('income_tax'),
            'total_pension' => $preview->sum('employee_pension'),
            'total_net'   => $preview->sum('net_salary'),
        ]);
    }

    // HR submits payroll
    public function submit(Request $request)
    {
        $request->validate([
            'company_id' => 'required|exists:companies,id',
            'month'      => 'required|string',
        ]);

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
                    'employee_id'       => $employee->id,
                    'basic_salary'      => $employee->basic_salary,
                    'transport_allowance' => $employee->transport_allowance,
                    'housing_allowance' => $employee->housing_allowance,
                    'position_allowance' => $employee->position_allowance,
                    ...$calc,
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
    public function index(Request $request)
    {
        $batches = PayrollBatch::where('company_id', $request->company_id)
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($batches);
    }

    // Get single payroll batch with all records
    public function show(PayrollBatch $payrollBatch)
    {
        return response()->json(
            $payrollBatch->load('salaryRecords.employee')
        );
    }
}
