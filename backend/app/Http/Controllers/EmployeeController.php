<?php

namespace App\Http\Controllers;

use App\Models\Employee;
use Illuminate\Http\Request;

class EmployeeController extends Controller
{
    public function index(Request $request)
    {
        $employees = Employee::where('company_id', $request->company_id)
            ->where('status', 'active')
            ->get();

        return response()->json($employees);
    }

   public function store(Request $request)
{
    $request->validate([
        'company_id'          => 'required|exists:companies,id',
        'full_name'           => 'required|string',
        'email'               => 'required|email|unique:employees',
        'phone'               => 'required|string',
        'position'            => 'required|string',
        'department'          => 'required|string',
        'bank_name'           => 'required|string',
        'bank_account_number' => 'required|string',
        'basic_salary'        => 'required|numeric|min:0',
    ]);

    // Create the employee record
    $employee = Employee::create($request->all());

    // Automatically create a login account for the employee
    $userExists = \App\Models\User::where('email', $request->email)->exists();

    if (!$userExists) {
        \App\Models\User::create([
            'name'       => $request->full_name,
            'email'      => $request->email,
            'password'   => \Illuminate\Support\Facades\Hash::make('password123'),
            'role'       => 'employee',
            'company_id' => $request->company_id,
        ]);
    }

    return response()->json([
        'message'  => 'Employee added successfully. Login credentials: email is their work email, default password is password123',
        'employee' => $employee,
    ], 201);
}

    public function show(Employee $employee)
    {
        return response()->json($employee->load('salaryRecords'));
    }

    public function update(Request $request, Employee $employee)
    {
        $employee->update($request->all());

        return response()->json([
            'message'  => 'Employee updated successfully',
            'employee' => $employee,
        ]);
    }

    public function destroy(Employee $employee)
    {
        $employee->update(['status' => 'inactive']);

        return response()->json([
            'message' => 'Employee deactivated successfully',
        ]);
    }
}