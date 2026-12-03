<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Employee;
use App\Models\PayrollBatch;
use App\Models\SalaryRecord;
use App\Models\TransactionLog;
use App\Models\User;
use Database\Seeders\TaxBracketSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class Phase1SecurityAndSyncTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(TaxBracketSeeder::class);
    }

    public function test_hr_cannot_preview_or_submit_payroll_for_another_company(): void
    {
        $companyA = Company::create([
            'name' => 'Company A',
            'tin_number' => '1111111111',
            'industry' => 'Tech',
            'city' => 'Addis Ababa',
            'address' => 'Bole',
            'phone' => '+251911000001',
            'email' => 'companya@test.et',
        ]);

        $companyB = Company::create([
            'name' => 'Company B',
            'tin_number' => '2222222222',
            'industry' => 'Retail',
            'city' => 'Addis Ababa',
            'address' => 'Merkato',
            'phone' => '+251911000002',
            'email' => 'companyb@test.et',
        ]);

        $hrA = User::create([
            'name' => 'HR A',
            'email' => 'hra@test.et',
            'password' => Hash::make('Password123!'),
            'role' => 'hr',
            'company_id' => $companyA->id,
        ]);

        $empB = Employee::create([
            'company_id' => $companyB->id,
            'full_name' => 'Emp B',
            'email' => 'empb@test.et',
            'phone' => '+251911000003',
            'position' => 'Dev',
            'department' => 'Eng',
            'bank_name' => 'CBE',
            'bank_account_number' => '1000999999999',
            'basic_salary' => 10000,
            'status' => 'active',
        ]);

        $this->actingAs($hrA)
            ->postJson('/api/payroll/preview', ['company_id' => $companyB->id])
            ->assertStatus(403);

        $this->actingAs($hrA)
            ->postJson('/api/payroll/submit', [
                'company_id' => $companyB->id,
                'month' => '2026-07',
            ])
            ->assertStatus(403);

        // Even without company_id, passing another company's employee_id in adjustments must fail validation
        $this->actingAs($hrA)
            ->postJson('/api/payroll/preview', [
                'adjustments' => [
                    ['employee_id' => $empB->id, 'bonus' => 500],
                ],
            ])
            ->assertStatus(422);
    }

    public function test_submit_rejects_empty_employees_and_existing_rejected_month(): void
    {
        $company = Company::create([
            'name' => 'Solo Tech',
            'tin_number' => '3333333333',
            'industry' => 'Tech',
            'city' => 'Addis Ababa',
            'address' => 'Bole',
            'phone' => '+251911000010',
            'email' => 'solo@test.et',
        ]);

        $hr = User::create([
            'name' => 'HR Solo',
            'email' => 'hrsolo@test.et',
            'password' => Hash::make('Password123!'),
            'role' => 'hr',
            'company_id' => $company->id,
        ]);

        // No active employees -> 422
        $this->actingAs($hr)
            ->postJson('/api/payroll/submit', ['month' => '2026-07'])
            ->assertStatus(422);

        Employee::create([
            'company_id' => $company->id,
            'full_name' => 'Abebe Kebede',
            'email' => 'abebe@test.et',
            'phone' => '+251911000011',
            'position' => 'Accountant',
            'department' => 'Finance',
            'bank_name' => 'CBE',
            'bank_account_number' => '1000123456789',
            'basic_salary' => 12000,
            'status' => 'active',
        ]);

        PayrollBatch::create([
            'company_id' => $company->id,
            'month' => '2026-07',
            'total_gross' => 12000,
            'total_tax' => 1500,
            'total_pension' => 840,
            'total_net' => 9660,
            'status' => 'bank_rejected',
            'rejection_reason' => 'Test rejection',
            'submitted_by' => $hr->id,
        ]);

        // Submitting same rejected month should return friendly 422 instead of SQL 500
        $this->actingAs($hr)
            ->postJson('/api/payroll/submit', ['month' => '2026-07'])
            ->assertStatus(422)
            ->assertJsonPath('existing_status', 'bank_rejected');
    }

    public function test_employee_my_profile_loads_payroll_batch_and_update_syncs_user_email(): void
    {
        $company = Company::create([
            'name' => 'Sync Corp',
            'tin_number' => '4444444444',
            'industry' => 'Tech',
            'city' => 'Addis Ababa',
            'address' => 'Kazanchis',
            'phone' => '+251911000020',
            'email' => 'sync@test.et',
        ]);

        $hr = User::create([
            'name' => 'HR Sync',
            'email' => 'hrsync@test.et',
            'password' => Hash::make('Password123!'),
            'role' => 'hr',
            'company_id' => $company->id,
        ]);

        $employee = Employee::create([
            'company_id' => $company->id,
            'full_name' => 'Old Name',
            'email' => 'old.emp@test.et',
            'phone' => '+251911000021',
            'position' => 'Engineer',
            'department' => 'IT',
            'bank_name' => 'CBE',
            'bank_account_number' => '1000555555555',
            'basic_salary' => 15000,
            'status' => 'active',
        ]);

        $empUser = User::create([
            'name' => 'Old Name',
            'email' => 'old.emp@test.et',
            'password' => Hash::make('Employee123!'),
            'role' => 'employee',
            'company_id' => $company->id,
        ]);

        $batch = PayrollBatch::create([
            'company_id' => $company->id,
            'month' => '2026-06',
            'total_gross' => 15000,
            'total_tax' => 2500,
            'total_pension' => 1050,
            'total_net' => 11450,
            'status' => 'processed',
            'submitted_by' => $hr->id,
        ]);

        SalaryRecord::create([
            'payroll_batch_id' => $batch->id,
            'employee_id' => $employee->id,
            'basic_salary' => 15000,
            'gross_salary' => 15000,
            'income_tax' => 2500,
            'employee_pension' => 1050,
            'employer_pension' => 1650,
            'net_salary' => 11450,
            'payment_status' => 'paid',
            'transaction_reference' => 'PAY-TEST1234',
        ]);

        // HR updates employee name and email -> linked User must stay in sync
        $this->actingAs($hr)
            ->putJson("/api/employees/{$employee->id}", [
                'full_name' => 'New Name',
                'email' => 'new.emp@test.et',
            ])
            ->assertStatus(200);

        $empUser->refresh();
        $this->assertEquals('New Name', $empUser->name);
        $this->assertEquals('new.emp@test.et', $empUser->email);

        // Employee calls /employee/me -> finds profile and includes payroll_batch.month
        $this->actingAs($empUser)
            ->getJson('/api/employee/me')
            ->assertStatus(200)
            ->assertJsonPath('salary_records.0.payroll_batch.month', '2026-06');
    }

    public function test_transaction_log_encrypts_account_numbers_at_rest(): void
    {
        $company = Company::create([
            'name' => 'Crypto Bank Corp',
            'tin_number' => '5555555555',
            'industry' => 'Finance',
            'city' => 'Addis Ababa',
            'address' => 'Bole',
            'phone' => '+251911000030',
            'email' => 'crypto@test.et',
            'bank_name' => 'CBE',
            'bank_account_number' => '1000111222333',
        ]);

        $hr = User::create([
            'name' => 'HR Crypto',
            'email' => 'hrcrypto@test.et',
            'password' => Hash::make('Password123!'),
            'role' => 'hr',
            'company_id' => $company->id,
        ]);

        $employee = Employee::create([
            'company_id' => $company->id,
            'full_name' => 'Test Emp',
            'email' => 'emp.crypto@test.et',
            'phone' => '+251911000031',
            'position' => 'Analyst',
            'department' => 'Ops',
            'bank_name' => 'CBE',
            'bank_account_number' => '1000444555666',
            'basic_salary' => 10000,
            'status' => 'active',
        ]);

        $batch = PayrollBatch::create([
            'company_id' => $company->id,
            'month' => '2026-08',
            'total_gross' => 10000,
            'total_tax' => 2045,
            'total_pension' => 700,
            'total_net' => 7255,
            'status' => 'submitted',
            'submitted_by' => $hr->id,
        ]);

        $record = SalaryRecord::create([
            'payroll_batch_id' => $batch->id,
            'employee_id' => $employee->id,
            'basic_salary' => 10000,
            'gross_salary' => 10000,
            'income_tax' => 2045,
            'employee_pension' => 700,
            'employer_pension' => 1100,
            'net_salary' => 7255,
            'payment_status' => 'pending',
        ]);

        $log = TransactionLog::create([
            'salary_record_id' => $record->id,
            'reference' => 'PAY-ENC-001',
            'amount' => 7255,
            'from_account' => '1000111222333',
            'to_account' => '1000444555666',
            'status' => 'simulated',
        ]);

        $raw = DB::table('transaction_logs')->where('id', $log->id)->first();
        $this->assertNotEquals('1000111222333', $raw->from_account);
        $this->assertNotEquals('1000444555666', $raw->to_account);
        $this->assertEquals('1000111222333', $log->fresh()->from_account);
        $this->assertEquals('1000444555666', $log->fresh()->to_account);
    }
}
