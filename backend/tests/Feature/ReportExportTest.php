<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Employee;
use App\Models\PayrollBatch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ReportExportTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;
    private User $hr;
    private User $bankOfficer;
    private User $employeeUser;
    private PayrollBatch $batch;

    protected function setUp(): void
    {
        parent::setUp();

        $this->company = Company::create([
            'name' => 'Compliance Exports PLC',
            'tin_number' => '0011223344',
            'industry' => 'Services',
            'city' => 'Addis Ababa',
            'address' => 'Kazanchis',
            'phone' => '+251911001100',
            'email' => 'exports@test.et',
            'bank_name' => 'Commercial Bank of Ethiopia',
            'bank_account_number' => '1000001122334',
        ]);

        $this->hr = User::create([
            'name' => 'HR Exports',
            'email' => 'hr@exports.et',
            'password' => Hash::make('Pass12345!'),
            'role' => 'hr',
            'company_id' => $this->company->id,
        ]);

        $this->bankOfficer = User::create([
            'name' => 'Bank Exports',
            'email' => 'bank@exports.et',
            'password' => Hash::make('Pass12345!'),
            'role' => 'bank_officer',
        ]);

        $emp = Employee::create([
            'company_id' => $this->company->id,
            'full_name' => 'Tadesse Hailu',
            'email' => 'tadesse@exports.et',
            'phone' => '+251911009988',
            'position' => 'Manager',
            'department' => 'Ops',
            'bank_name' => 'Commercial Bank of Ethiopia',
            'bank_account_number' => '1000998877665',
            'basic_salary' => 20000,
            'transport_allowance' => 2000,
            'status' => 'active',
        ]);

        $this->employeeUser = User::create([
            'name' => 'Tadesse Hailu',
            'email' => 'tadesse@exports.et',
            'password' => Hash::make('Pass12345!'),
            'role' => 'employee',
            'company_id' => $this->company->id,
        ]);

        $this->batch = PayrollBatch::create([
            'company_id' => $this->company->id,
            'month' => '2026-09',
            'total_gross' => 22000,
            'total_tax' => 6200,
            'total_pension' => 1400,
            'total_net' => 14400,
            'status' => 'processed',
            'bank_reference' => 'TXN-EXP-001',
            'submitted_by' => $this->hr->id,
        ]);

        $this->batch->salaryRecords()->create([
            'employee_id' => $emp->id,
            'basic_salary' => 20000,
            'transport_allowance' => 2000,
            'gross_salary' => 22000,
            'taxable_income' => 22000,
            'income_tax' => 6200,
            'employee_pension' => 1400,
            'employer_pension' => 2200,
            'total_deductions' => 0,
            'net_salary' => 14400,
            'payment_status' => 'paid',
            'transaction_reference' => 'PAY-EXP001',
        ]);
    }

    public function test_hr_can_export_all_four_compliance_and_disbursement_csvs(): void
    {
        $register = $this->actingAs($this->hr)
            ->get("/api/payroll/{$this->batch->id}/export/register")
            ->assertStatus(200);
        $this->assertStringContainsString('MASTER PAYROLL REGISTER', $register->streamedContent());
        $this->assertStringContainsString('Tadesse Hailu', $register->streamedContent());

        $era = $this->actingAs($this->hr)
            ->get("/api/payroll/{$this->batch->id}/export/era-tax")
            ->assertStatus(200);
        $this->assertStringContainsString('EMPLOYMENT INCOME TAX DECLARATION', $era->streamedContent());
        $this->assertStringContainsString('0011223344', $era->streamedContent());

        $pension = $this->actingAs($this->hr)
            ->get("/api/payroll/{$this->batch->id}/export/pension")
            ->assertStatus(200);
        $this->assertStringContainsString('PENSION CONTRIBUTION SCHEDULE', $pension->streamedContent());
        $this->assertStringContainsString('3600.00', $pension->streamedContent()); // 1400 + 2200

        $bankCsv = $this->actingAs($this->hr)
            ->get("/api/payroll/{$this->batch->id}/export/bank-disbursement")
            ->assertStatus(200);
        $this->assertStringContainsString('COMMERCIAL BANK BULK SALARY DISBURSEMENT SCHEDULE', $bankCsv->streamedContent());
        $this->assertStringContainsString('14400.00', $bankCsv->streamedContent());
    }

    public function test_bank_officer_exports_and_employee_forbidden_from_exports(): void
    {
        $disb = $this->actingAs($this->bankOfficer)
            ->get("/api/bank/{$this->batch->id}/export/disbursement")
            ->assertStatus(200);
        $this->assertStringContainsString('1000998877665', $disb->streamedContent());

        $reg = $this->actingAs($this->bankOfficer)
            ->get("/api/bank/{$this->batch->id}/export/register")
            ->assertStatus(200);
        $this->assertStringContainsString('Compliance Exports PLC', $reg->streamedContent());

        $this->actingAs($this->employeeUser)
            ->get("/api/payroll/{$this->batch->id}/export/register")
            ->assertStatus(403);
    }
}
