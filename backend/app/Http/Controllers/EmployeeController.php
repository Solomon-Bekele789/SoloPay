<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class EmployeeController extends Controller
{
    /**
     * List all active employees for the authenticated HR's company.
     * Ignores any company_id query param — always uses the token owner's company (fix 3.4).
     */
    public function index(Request $request)
    {
        $employees = Employee::where('company_id', $request->user()->company_id)
            ->where('status', 'active')
            ->get();

        return response()->json($employees);
    }

    /**
     * Add a new employee.
     * company_id is taken from the authenticated user — never from the request body (fix 3.4).
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'full_name'           => 'required|string|max:255',
            'email'               => 'required|email|unique:employees,email|max:255',
            'phone'               => 'required|string|max:20',
            'position'            => 'required|string|max:100',
            'department'          => 'required|string|max:100',
            'bank_name'           => 'required|string|max:100',
            'bank_account_number' => 'required|string|max:50',
            'basic_salary'        => 'required|numeric|min:0',
            'transport_allowance' => 'sometimes|numeric|min:0',
            'housing_allowance'   => 'sometimes|numeric|min:0',
            'position_allowance'  => 'sometimes|numeric|min:0',
        ]);

        // Always use the authenticated user's company — never trust the client (fix 3.4)
        $validated['company_id'] = $request->user()->company_id;
        $validated['status']     = 'active';

        $employee = Employee::create($validated);

        // Create a login account for the employee
        if (!User::where('email', $validated['email'])->exists()) {
            $plainPassword = Str::password(12);

            User::create([
                'name'       => $validated['full_name'],
                'email'      => $validated['email'],
                'password'   => Hash::make($plainPassword),
                'role'       => 'employee',
                'company_id' => $validated['company_id'],
            ]);

            // TODO: Send via email once mail is configured (fix 3.6)
            // Remove temp_password log line after email is wired up
            Log::info('Employee account created', [
                'employee_id'   => $employee->id,
                'email'         => $validated['email'],
                'temp_password' => $plainPassword,
            ]);
        }

        return response()->json([
            'message'  => 'Employee added successfully. Login credentials have been prepared — wire up email to deliver them securely.',
            'employee' => $employee,
        ], 201);
    }

    /**
     * Show a single employee — ownership verified (fix 3.4).
     * HR can only view employees belonging to their own company.
     */
    public function show(Request $request, Employee $employee)
    {
        $this->authorizeEmployee($request, $employee);

        return response()->json($employee->load('salaryRecords'));
    }

    /**
     * Update an employee — strict validation, ownership verified (fix 3.4).
     * HR can only update employees in their own company.
     * Sensitive fields like company_id and status cannot be freely changed.
     */
    public function update(Request $request, Employee $employee)
    {
        $this->authorizeEmployee($request, $employee);

        $validated = $request->validate([
            'full_name'           => 'sometimes|required|string|max:255',
            'phone'               => 'sometimes|required|string|max:20',
            'position'            => 'sometimes|required|string|max:100',
            'department'          => 'sometimes|required|string|max:100',
            'bank_name'           => 'sometimes|required|string|max:100',
            'bank_account_number' => 'sometimes|required|string|max:50',
            'basic_salary'        => 'sometimes|required|numeric|min:0',
            'transport_allowance' => 'sometimes|numeric|min:0',
            'housing_allowance'   => 'sometimes|numeric|min:0',
            'position_allowance'  => 'sometimes|numeric|min:0',

            // Email changes must remain unique but exclude current record
            'email' => 'sometimes|required|email|unique:employees,email,' . $employee->id,

            // company_id, status are NOT accepted here
            // status is only changed via destroy() (deactivate)
        ]);

        $employee->update($validated);

        return response()->json([
            'message'  => 'Employee updated successfully.',
            'employee' => $employee->fresh(),
        ]);
    }

    /**
     * Soft-deactivate an employee — ownership verified (fix 3.4).
     * Hard delete is intentionally prevented — payroll history must be preserved.
     */
    public function destroy(Request $request, Employee $employee)
    {
        $this->authorizeEmployee($request, $employee);

        $employee->update(['status' => 'inactive']);

        return response()->json([
            'message' => "Employee {$employee->full_name} has been deactivated. Their payroll history is preserved.",
        ]);
    }

    /**
     * Employee portal: return only the authenticated user's own profile.
     * Prevents employees from seeing each other's data (fix 2.3).
     */
    public function myProfile(Request $request)
    {
        $employee = Employee::where('email', $request->user()->email)
            ->where('company_id', $request->user()->company_id)
            ->with('salaryRecords')
            ->first();

        if (!$employee) {
            return response()->json(['message' => 'Employee profile not found.'], 404);
        }

        return response()->json($employee);
    }

    /**
     * Ownership guard — abort 403 if the employee doesn't belong to this HR's company.
     * Called at the start of show(), update(), and destroy().
     */
    private function authorizeEmployee(Request $request, Employee $employee): void
    {
        if ($employee->company_id !== $request->user()->company_id) {
            abort(403, 'You do not have permission to access this employee.');
        }
    }
}
