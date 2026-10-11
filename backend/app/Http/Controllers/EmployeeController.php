<?php

namespace App\Http\Controllers;

use App\Mail\EmployeeWelcomeMail;
use App\Models\Employee;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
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
            $loginUrl      = rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/') . '/login';

            User::create([
                'name'                 => $validated['full_name'],
                'email'                => $validated['email'],
                'password'             => Hash::make($plainPassword),
                'role'                 => 'employee',
                'company_id'           => $validated['company_id'],
                'must_change_password' => true,
            ]);

            // Send welcome email with temp credentials
            try {
                Mail::to($validated['email'])->send(new EmployeeWelcomeMail(
                    employeeName: $validated['full_name'],
                    email:        $validated['email'],
                    tempPassword: $plainPassword,
                    companyName:  $request->user()->company->name,
                    loginUrl:     $loginUrl,
                ));
                Log::info('Employee welcome email sent', ['email' => $validated['email']]);
            } catch (\Exception $e) {
                // Email failed — log the temp password as fallback so HR can share manually
                Log::error('Failed to send employee welcome email', [
                    'email'         => $validated['email'],
                    'error'         => $e->getMessage(),
                    'temp_password' => $plainPassword,
                ]);
            }
        }

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'create_employee',
            model: Employee::class,
            modelId: $employee->id,
            old: null,
            new: $employee->only(['full_name', 'email', 'position', 'department', 'basic_salary'])
        );

        return response()->json([
            'message'  => 'Employee added successfully. Login credentials have been prepared — wire up email to deliver them securely.',
            'employee' => $employee,
        ], 201);
    }

    /**
     * Download a sample CSV template for bulk employee import.
     */
    public function exportTemplate()
    {
        $headers = [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="SoloPay_Employee_Import_Template.csv"',
            'Pragma'              => 'no-cache',
            'Cache-Control'       => 'must-revalidate, post-check=0, pre-check=0',
            'Expires'             => '0',
        ];

        $callback = function () {
            $out = fopen('php://output', 'w');
            // Write UTF-8 BOM for Microsoft Excel compatibility
            fputs($out, "\xEF\xBB\xBF");

            // Header row
            fputcsv($out, [
                'full_name',
                'email',
                'phone',
                'position',
                'department',
                'bank_name',
                'bank_account_number',
                'basic_salary',
                'transport_allowance',
                'housing_allowance',
                'position_allowance',
            ]);

            // Sample rows with realistic Ethiopian payroll data
            fputcsv($out, [
                'Abebe Bikila',
                'abebe.bikila@example.com',
                '+251911223344',
                'Senior Accountant',
                'Finance',
                'Commercial Bank of Ethiopia',
                '1000123456789',
                '18000',
                '1500',
                '2000',
                '500',
            ]);

            fputcsv($out, [
                'Almaz Ayana',
                'almaz.ayana@example.com',
                '+251922334455',
                'HR Specialist',
                'Operations',
                'Awash Bank',
                '0132045678900',
                '14000',
                '1200',
                '1500',
                '0',
            ]);

            fputcsv($out, [
                'Dawit Tsige',
                'dawit.tsige@example.com',
                '+251933445566',
                'Software Engineer',
                'Engineering',
                'Dashen Bank',
                '5100098765432',
                '22000',
                '2000',
                '3000',
                '1000',
            ]);

            fclose($out);
        };

        return response()->stream($callback, 200, $headers);
    }

    /**
     * Bulk import employees from a CSV file.
     * Auto-creates employee records, user login accounts, and audits the import.
     */
    public function import(Request $request)
    {
        $request->validate([
            'file' => 'required|file|max:5120',
        ]);

        $file = $request->file('file');
        $handle = fopen($file->getRealPath(), 'r');

        if ($handle === false) {
            return response()->json(['message' => 'Unable to read the uploaded CSV file.'], 422);
        }

        // Handle UTF-8 BOM if present
        $bom = fgets($handle, 4);
        if (!str_starts_with($bom, "\xEF\xBB\xBF")) {
            fseek($handle, 0);
        }

        // Read header row
        $headerRow = fgetcsv($handle);
        if (!$headerRow) {
            fclose($handle);
            return response()->json(['message' => 'The uploaded CSV file is empty.'], 422);
        }

        // Normalize header column names
        $fieldMap = [];
        foreach ($headerRow as $idx => $rawHeader) {
            $normalized = strtolower(trim(str_replace([' ', '-', '_'], '', $rawHeader)));
            $col = match ($normalized) {
                'fullname', 'name', 'employeename'                             => 'full_name',
                'email', 'emailaddress'                                         => 'email',
                'phone', 'phonenumber', 'mobile', 'tel'                         => 'phone',
                'position', 'jobtitle', 'role', 'title'                         => 'position',
                'department', 'dept'                                            => 'department',
                'bankname', 'bank'                                              => 'bank_name',
                'bankaccountnumber', 'accountnumber', 'account', 'bankaccount'  => 'bank_account_number',
                'basicsalary', 'salary', 'basic'                                => 'basic_salary',
                'transportallowance', 'transport'                               => 'transport_allowance',
                'housingallowance', 'housing'                                   => 'housing_allowance',
                'positionallowance'                                             => 'position_allowance',
                default                                                         => null,
            };

            if ($col) {
                $fieldMap[$col] = $idx;
            }
        }

        $requiredColumns = [
            'full_name', 'email', 'phone', 'position',
            'department', 'bank_name', 'bank_account_number', 'basic_salary'
        ];

        $missingColumns = array_diff($requiredColumns, array_keys($fieldMap));
        if (!empty($missingColumns)) {
            fclose($handle);
            return response()->json([
                'message' => 'The CSV is missing required columns: ' . implode(', ', $missingColumns),
                'missing_columns' => array_values($missingColumns),
            ], 422);
        }

        $companyId   = $request->user()->company_id;
        $companyName = $request->user()->company?->name ?? 'SoloPay';
        $loginUrl    = rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/') . '/login';

        $imported   = [];
        $errors     = [];
        $seenEmails = [];
        $rowNum     = 1; // 1 represents the header row

        while (($row = fgetcsv($handle)) !== false) {
            $rowNum++;

            // Skip completely empty rows
            if (empty(array_filter($row, fn($val) => trim((string)$val) !== ''))) {
                continue;
            }

            $data = [];
            foreach ($fieldMap as $field => $colIdx) {
                $data[$field] = isset($row[$colIdx]) ? trim((string)$row[$colIdx]) : null;
            }

            // Defaults for optional allowances
            $data['transport_allowance'] = is_numeric($data['transport_allowance'] ?? null) ? (float) $data['transport_allowance'] : 0.0;
            $data['housing_allowance']   = is_numeric($data['housing_allowance'] ?? null) ? (float) $data['housing_allowance'] : 0.0;
            $data['position_allowance']  = is_numeric($data['position_allowance'] ?? null) ? (float) $data['position_allowance'] : 0.0;

            // Validate required fields
            $rowErrors = [];
            foreach ($requiredColumns as $req) {
                if (empty($data[$req]) && $data[$req] !== '0' && $data[$req] !== 0) {
                    $rowErrors[] = "Missing {$req}.";
                }
            }

            // Validate email
            if (!empty($data['email'])) {
                $emailLower = strtolower($data['email']);
                if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
                    $rowErrors[] = "Invalid email format '{$data['email']}'.";
                } elseif (isset($seenEmails[$emailLower])) {
                    $rowErrors[] = "Email '{$data['email']}' is duplicated in this CSV file.";
                } elseif (Employee::where('email', $data['email'])->exists()) {
                    $rowErrors[] = "Employee with email '{$data['email']}' already exists in SoloPay.";
                }
            }

            // Validate salary
            if (isset($data['basic_salary']) && (!is_numeric($data['basic_salary']) || (float) $data['basic_salary'] < 0)) {
                $rowErrors[] = "Basic salary must be a positive number.";
            }

            if (!empty($rowErrors)) {
                $errors[] = [
                    'row'    => $rowNum,
                    'name'   => $data['full_name'] ?? "Row {$rowNum}",
                    'email'  => $data['email'] ?? '—',
                    'reason' => implode(' ', $rowErrors),
                ];
                continue;
            }

            $seenEmails[strtolower($data['email'])] = true;

            // Create Employee record
            $employee = Employee::create([
                'company_id'          => $companyId,
                'full_name'           => $data['full_name'],
                'email'               => $data['email'],
                'phone'               => $data['phone'],
                'position'            => $data['position'],
                'department'          => $data['department'],
                'bank_name'           => $data['bank_name'],
                'bank_account_number' => $data['bank_account_number'],
                'basic_salary'        => (float) $data['basic_salary'],
                'transport_allowance' => $data['transport_allowance'],
                'housing_allowance'   => $data['housing_allowance'],
                'position_allowance'  => $data['position_allowance'],
                'status'              => 'active',
            ]);

            // Auto-provision User login credentials
            if (!User::where('email', $data['email'])->exists()) {
                $plainPassword = Str::password(12);

                User::create([
                    'name'                 => $data['full_name'],
                    'email'                => $data['email'],
                    'password'             => Hash::make($plainPassword),
                    'role'                 => 'employee',
                    'company_id'           => $companyId,
                    'must_change_password' => true,
                ]);

                try {
                    Mail::to($data['email'])->send(new EmployeeWelcomeMail(
                        employeeName: $data['full_name'],
                        email:        $data['email'],
                        tempPassword: $plainPassword,
                        companyName:  $companyName,
                        loginUrl:     $loginUrl,
                    ));
                    Log::info('Bulk import welcome email sent', ['email' => $data['email']]);
                } catch (\Exception $e) {
                    Log::error('Bulk import welcome email failed', [
                        'email'         => $data['email'],
                        'error'         => $e->getMessage(),
                        'temp_password' => $plainPassword,
                    ]);
                }
            }

            $imported[] = [
                'id'        => $employee->id,
                'full_name' => $employee->full_name,
                'email'     => $employee->email,
            ];
        }

        fclose($handle);

        $importedCount = count($imported);
        $skippedCount  = count($errors);

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'bulk_import_employees',
            model: Employee::class,
            modelId: $companyId,
            old: null,
            new: [
                'imported_count' => $importedCount,
                'skipped_count'  => $skippedCount,
                'error_count'    => count($errors),
            ]
        );

        return response()->json([
            'message'        => "Import completed: {$importedCount} employee(s) added successfully, {$skippedCount} skipped.",
            'imported_count' => $importedCount,
            'skipped_count'  => $skippedCount,
            'imported'       => $imported,
            'errors'         => $errors,
        ]);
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

        $old = $employee->only(['full_name', 'email', 'phone', 'position', 'department', 'basic_salary', 'bank_name', 'bank_account_number']);
        $employee->update($validated);

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'update_employee',
            model: Employee::class,
            modelId: $employee->id,
            old: $old,
            new: $employee->fresh()->only(['full_name', 'email', 'phone', 'position', 'department', 'basic_salary', 'bank_name', 'bank_account_number'])
        );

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

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'deactivate_employee',
            model: Employee::class,
            modelId: $employee->id,
            old: ['status' => 'active'],
            new: ['status' => 'inactive']
        );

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
