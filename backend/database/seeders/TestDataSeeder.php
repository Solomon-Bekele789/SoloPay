<?php

namespace Database\Seeders;

use App\Models\Company;
use App\Models\Employee;
use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Models\TransactionLog;
use App\Models\SmsLog;
use App\Models\User;
use App\Services\PayrollCalculator;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * TestDataSeeder — Comprehensive test data for all roles and workflows.
 *
 * Creates:
 *   - 2 complete companies with HR managers
 *   - 8 employees across two companies (various salary bands)
 *   - Employee login accounts for all employees
 *   - 3 payroll batches across different statuses:
 *       · 1 processed (approved, salaries paid) — tests employee payslip view
 *       · 1 submitted (pending bank review)     — tests bank approval flow
 *       · 1 bank_rejected                       — tests HR resubmit flow
 *
 * Run with: php artisan db:seed --class=TestDataSeeder
 * Or fresh:  php artisan migrate:fresh --seed
 */
class TestDataSeeder extends Seeder
{
    private PayrollCalculator $calculator;

    public function __construct(PayrollCalculator $calculator)
    {
        $this->calculator = $calculator;
    }

    public function run(): void
    {
        $this->command->info('');
        $this->command->info('  🌱 Seeding comprehensive test data...');
        $this->command->info('');

        // ── COMPANY 1: Habesha Tech PLC ──────────────────────────────────────
        $company1 = Company::firstOrCreate(
            ['tin_number' => '1234567890'],
            [
                'name'                => 'Habesha Tech PLC',
                'industry'            => 'IT & Technology',
                'city'                => 'Addis Ababa',
                'address'             => 'Bole Road, Friendship Building, Floor 5',
                'phone'               => '+251 911 234 567',
                'email'               => 'hr@habeshatech.et',
                'bank_name'           => 'Commercial Bank of Ethiopia',
                'bank_account_number' => '1000123456789',
                'status'              => 'active',
            ]
        );

        $hr1 = User::firstOrCreate(
            ['email' => 'hr@habeshatech.et'],
            [
                'name'       => 'Tigist Alemu',
                'password'   => Hash::make('HRPassword123!'),
                'role'       => 'hr',
                'company_id' => $company1->id,
            ]
        );

        // ── COMPANY 2: Selam Trading PLC ─────────────────────────────────────
        $company2 = Company::firstOrCreate(
            ['tin_number' => '9876543210'],
            [
                'name'                => 'Selam Trading PLC',
                'industry'            => 'Retail & Trade',
                'city'                => 'Addis Ababa',
                'address'             => 'Merkato, Main Street, Building B',
                'phone'               => '+251 922 345 678',
                'email'               => 'hr@selamtrading.et',
                'bank_name'           => 'Awash Bank',
                'bank_account_number' => '2000987654321',
                'status'              => 'active',
            ]
        );

        $hr2 = User::firstOrCreate(
            ['email' => 'hr@selamtrading.et'],
            [
                'name'       => 'Dawit Bekele',
                'password'   => Hash::make('HRPassword123!'),
                'role'       => 'hr',
                'company_id' => $company2->id,
            ]
        );

        // ── EMPLOYEES: Company 1 — Habesha Tech PLC ──────────────────────────
        $emp1Data = [
            [
                'full_name'           => 'Abebe Girma',
                'email'               => 'abebe.girma@habeshatech.et',
                'phone'               => '+251 911 111 001',
                'position'            => 'Senior Software Engineer',
                'department'          => 'Engineering',
                'bank_name'           => 'Commercial Bank of Ethiopia',
                'bank_account_number' => '1001100001001',
                'basic_salary'        => 25000,
                'transport_allowance' => 2000,
                'housing_allowance'   => 3000,
                'position_allowance'  => 1500,
            ],
            [
                'full_name'           => 'Birtukan Tadesse',
                'email'               => 'birtukan.tadesse@habeshatech.et',
                'phone'               => '+251 911 111 002',
                'position'            => 'UI/UX Designer',
                'department'          => 'Product',
                'bank_name'           => 'Dashen Bank',
                'bank_account_number' => '1001100002002',
                'basic_salary'        => 18000,
                'transport_allowance' => 1500,
                'housing_allowance'   => 2000,
                'position_allowance'  => 500,
            ],
            [
                'full_name'           => 'Chala Bekele',
                'email'               => 'chala.bekele@habeshatech.et',
                'phone'               => '+251 911 111 003',
                'position'            => 'Junior Developer',
                'department'          => 'Engineering',
                'bank_name'           => 'Commercial Bank of Ethiopia',
                'bank_account_number' => '1001100003003',
                'basic_salary'        => 8000,
                'transport_allowance' => 1000,
                'housing_allowance'   => 0,
                'position_allowance'  => 0,
            ],
            [
                'full_name'           => 'Desta Haile',
                'email'               => 'desta.haile@habeshatech.et',
                'phone'               => '+251 911 111 004',
                'position'            => 'HR Coordinator',
                'department'          => 'Human Resources',
                'bank_name'           => 'Awash Bank',
                'bank_account_number' => '1001100004004',
                'basic_salary'        => 12000,
                'transport_allowance' => 1000,
                'housing_allowance'   => 1000,
                'position_allowance'  => 500,
            ],
            [
                'full_name'           => 'Elias Mengistu',
                'email'               => 'elias.mengistu@habeshatech.et',
                'phone'               => '+251 911 111 005',
                'position'            => 'Finance Manager',
                'department'          => 'Finance',
                'bank_name'           => 'Bank of Abyssinia',
                'bank_account_number' => '1001100005005',
                'basic_salary'        => 30000,
                'transport_allowance' => 2500,
                'housing_allowance'   => 4000,
                'position_allowance'  => 2000,
            ],
        ];

        $company1Employees = [];
        foreach ($emp1Data as $data) {
            $emp = Employee::firstOrCreate(
                ['email' => $data['email']],
                array_merge($data, ['company_id' => $company1->id, 'status' => 'active'])
            );
            $company1Employees[] = $emp;

            User::firstOrCreate(
                ['email' => $data['email']],
                [
                    'name'       => $data['full_name'],
                    'password'   => Hash::make('Employee123!'),
                    'role'       => 'employee',
                    'company_id' => $company1->id,
                ]
            );
        }

        // ── EMPLOYEES: Company 2 — Selam Trading PLC ─────────────────────────
        $emp2Data = [
            [
                'full_name'           => 'Feven Worku',
                'email'               => 'feven.worku@selamtrading.et',
                'phone'               => '+251 922 222 001',
                'position'            => 'Sales Manager',
                'department'          => 'Sales',
                'bank_name'           => 'Awash Bank',
                'bank_account_number' => '2001200001001',
                'basic_salary'        => 20000,
                'transport_allowance' => 2000,
                'housing_allowance'   => 2500,
                'position_allowance'  => 1000,
            ],
            [
                'full_name'           => 'Getachew Molla',
                'email'               => 'getachew.molla@selamtrading.et',
                'phone'               => '+251 922 222 002',
                'position'            => 'Cashier',
                'department'          => 'Operations',
                'bank_name'           => 'Commercial Bank of Ethiopia',
                'bank_account_number' => '2001200002002',
                'basic_salary'        => 5500,
                'transport_allowance' => 500,
                'housing_allowance'   => 0,
                'position_allowance'  => 0,
            ],
            [
                'full_name'           => 'Hirut Tesfaye',
                'email'               => 'hirut.tesfaye@selamtrading.et',
                'phone'               => '+251 922 222 003',
                'position'            => 'Inventory Specialist',
                'department'          => 'Warehouse',
                'bank_name'           => 'Dashen Bank',
                'bank_account_number' => '2001200003003',
                'basic_salary'        => 7000,
                'transport_allowance' => 800,
                'housing_allowance'   => 0,
                'position_allowance'  => 0,
            ],
        ];

        $company2Employees = [];
        foreach ($emp2Data as $data) {
            $emp = Employee::firstOrCreate(
                ['email' => $data['email']],
                array_merge($data, ['company_id' => $company2->id, 'status' => 'active'])
            );
            $company2Employees[] = $emp;

            User::firstOrCreate(
                ['email' => $data['email']],
                [
                    'name'       => $data['full_name'],
                    'password'   => Hash::make('Employee123!'),
                    'role'       => 'employee',
                    'company_id' => $company2->id,
                ]
            );
        }

        // ── PAYROLL BATCH 1: Company 1 — PROCESSED (April 2026) ──────────────
        // This batch is fully approved and paid. Tests employee payslip view.
        $this->createBatch(
            company: $company1,
            employees: $company1Employees,
            month: '2026-04',
            status: 'processed',
            submittedBy: $hr1->id,
            submittedAt: now()->subDays(25),
            processedAt: now()->subDays(23),
            bankReference: 'TXN-APRIL2026-CBE',
            paymentStatus: 'paid',
        );

        // ── PAYROLL BATCH 2: Company 1 — SUBMITTED (May 2026) ────────────────
        // This batch is awaiting bank review. Tests bank officer approval flow.
        $this->createBatch(
            company: $company1,
            employees: $company1Employees,
            month: '2026-05',
            status: 'submitted',
            submittedBy: $hr1->id,
            submittedAt: now()->subHours(2),
            paymentStatus: 'pending',
        );

        // ── PAYROLL BATCH 3: Company 2 — BANK_REJECTED (April 2026) ──────────
        // This batch was rejected by bank officer. Tests HR resubmit flow.
        $batch3 = $this->createBatch(
            company: $company2,
            employees: $company2Employees,
            month: '2026-04',
            status: 'bank_rejected',
            submittedBy: $hr2->id,
            submittedAt: now()->subDays(10),
            paymentStatus: 'pending',
        );

        $batch3->update([
            'rejection_reason' => 'Insufficient balance in company account. Please top up Commercial Bank account ending 4321 and resubmit.',
        ]);

        // ── OUTPUT CREDENTIALS ────────────────────────────────────────────────
        $this->command->info('');
        $this->command->info('  ✅ Test data seeded successfully!');
        $this->command->info('');
        $this->command->line('  ┌─────────────────────────────────────────────────────────────┐');
        $this->command->line('  │                  TEST CREDENTIALS                           │');
        $this->command->line('  ├─────────────────────────────────────────────────────────────┤');
        $this->command->line('  │  ADMIN                                                      │');
        $this->command->line('  │    admin@solopay.et         /  Admin@SoloPay2026!            │');
        $this->command->line('  ├─────────────────────────────────────────────────────────────┤');
        $this->command->line('  │  BANK OFFICER                                               │');
        $this->command->line('  │    officer@cbe.et           /  Bank@SoloPay2026!             │');
        $this->command->line('  ├─────────────────────────────────────────────────────────────┤');
        $this->command->line('  │  HR MANAGERS                                                │');
        $this->command->line('  │    hr@habeshatech.et        /  HRPassword123!               │');
        $this->command->line('  │    hr@selamtrading.et       /  HRPassword123!               │');
        $this->command->line('  ├─────────────────────────────────────────────────────────────┤');
        $this->command->line('  │  EMPLOYEES (password: Employee123! for all)                 │');
        $this->command->line('  │  Habesha Tech:                                              │');
        $this->command->line('  │    abebe.girma@habeshatech.et    (ETB 25,000 basic)         │');
        $this->command->line('  │    birtukan.tadesse@habeshatech.et  (ETB 18,000 basic)      │');
        $this->command->line('  │    chala.bekele@habeshatech.et  (ETB 8,000 basic)           │');
        $this->command->line('  │    desta.haile@habeshatech.et   (ETB 12,000 basic)          │');
        $this->command->line('  │    elias.mengistu@habeshatech.et  (ETB 30,000 basic)        │');
        $this->command->line('  │  Selam Trading:                                             │');
        $this->command->line('  │    feven.worku@selamtrading.et  (ETB 20,000 basic)          │');
        $this->command->line('  │    getachew.molla@selamtrading.et  (ETB 5,500 basic)        │');
        $this->command->line('  │    hirut.tesfaye@selamtrading.et  (ETB 7,000 basic)         │');
        $this->command->line('  ├─────────────────────────────────────────────────────────────┤');
        $this->command->line('  │  PAYROLL STATE                                              │');
        $this->command->line('  │  Habesha Tech — April 2026: PROCESSED (salaries paid)      │');
        $this->command->line('  │  Habesha Tech — May 2026:   SUBMITTED (awaiting bank)      │');
        $this->command->line('  │  Selam Trading — April 2026: REJECTED (HR can resubmit)    │');
        $this->command->line('  └─────────────────────────────────────────────────────────────┘');
        $this->command->info('');
    }

    /**
     * Create a payroll batch with salary records, transaction logs, and SMS logs.
     */
    private function createBatch(
        Company $company,
        array $employees,
        string $month,
        string $status,
        int $submittedBy,
        $submittedAt,
        $processedAt = null,
        string $bankReference = null,
        string $paymentStatus = 'pending',
    ): PayrollBatch {
        // Skip if batch already exists for this company/month
        $existing = PayrollBatch::where('company_id', $company->id)
            ->where('month', $month)
            ->first();

        if ($existing) {
            return $existing;
        }

        $totalGross = $totalTax = $totalPension = $totalNet = 0;
        $records = [];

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
                'employee'   => $employee,
                'calc'       => $calc,
            ];
        }

        $batch = PayrollBatch::create([
            'company_id'      => $company->id,
            'month'           => $month,
            'total_gross'     => round($totalGross, 2),
            'total_tax'       => round($totalTax, 2),
            'total_pension'   => round($totalPension, 2),
            'total_net'       => round($totalNet, 2),
            'status'          => $status,
            'submitted_by'    => $submittedBy,
            'submitted_at'    => $submittedAt,
            'processed_at'    => $processedAt,
            'bank_reference'  => $bankReference,
            'rejection_reason' => null,
        ]);

        foreach ($records as $item) {
            $employee = $item['employee'];
            $calc     = $item['calc'];
            $ref      = $paymentStatus === 'paid'
                ? 'PAY-' . strtoupper(Str::random(8))
                : null;

            $salaryRecord = SalaryRecord::create([
                'payroll_batch_id'       => $batch->id,
                'employee_id'            => $employee->id,
                'basic_salary'           => $employee->basic_salary,
                'transport_allowance'    => $employee->transport_allowance,
                'housing_allowance'      => $employee->housing_allowance,
                'position_allowance'     => $employee->position_allowance,
                'overtime_pay'           => 0,
                'bonus'                  => 0,
                'advance_deduction'      => 0,
                'unpaid_leave_deduction' => 0,
                'gross_salary'           => $calc['gross_salary'],
                'taxable_income'         => $calc['taxable_income'],
                'income_tax'             => $calc['income_tax'],
                'employee_pension'       => $calc['employee_pension'],
                'employer_pension'       => $calc['employer_pension'],
                'total_deductions'       => $calc['total_deductions'],
                'net_salary'             => $calc['net_salary'],
                'payment_status'         => $paymentStatus,
                'transaction_reference'  => $ref,
            ]);

            // Create transaction log and SMS log for paid records
            if ($paymentStatus === 'paid' && $ref) {
                TransactionLog::create([
                    'salary_record_id' => $salaryRecord->id,
                    'reference'        => $ref,
                    'amount'           => $calc['net_salary'],
                    'from_account'     => $company->bank_account_number,
                    'to_account'       => $employee->bank_account_number,
                    'status'           => 'simulated',
                    'bank_response'    => [
                        'stub'      => true,
                        'message'   => 'Seeded simulated transaction',
                        'timestamp' => now()->toIso8601String(),
                    ],
                    'processed_at'     => $processedAt ?? now(),
                ]);

                SmsLog::create([
                    'phone'    => $employee->phone,
                    'message'  => "Dear {$employee->full_name}, ETB " .
                                  number_format($calc['net_salary'], 2) .
                                  " deposited. Ref: {$ref}. -SoloPay",
                    'status'   => 'pending',
                    'provider' => 'stub',
                ]);
            }
        }

        return $batch;
    }
}
