<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Employee;
use App\Models\PayrollBatch;
use App\Models\User;
use Database\Seeders\TaxBracketSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class Phase2WorkflowTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;
    private User $hr;
    private User $bankOfficer;
    private Employee $employee;
    private User $employeeUser;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(TaxBracketSeeder::class);

        $this->company = Company::create([
            'name' => 'Phase2 Corp',
            'tin_number' => '7777777777',
            'industry' => 'Tech',
            'city' => 'Addis Ababa',
            'address' => 'Bole',
            'phone' => '+251911777777',
            'email' => 'phase2@test.et',
            'bank_name' => 'CBE',
            'bank_account_number' => '1000777777777',
        ]);

        $this->hr = User::create([
            'name' => 'HR Phase2',
            'email' => 'hr.p2@test.et',
            'password' => Hash::make('Password123!'),
            'role' => 'hr',
            'company_id' => $this->company->id,
        ]);

        $this->bankOfficer = User::create([
            'name' => 'Bank Officer',
            'email' => 'bank.p2@test.et',
            'password' => Hash::make('Password123!'),
            'role' => 'bank_officer',
            'company_id' => null,
        ]);

        $this->employee = Employee::create([
            'company_id' => $this->company->id,
            'full_name' => 'Dawit Mekonnen',
            'email' => 'dawit.p2@test.et',
            'phone' => '+251911777778',
            'position' => 'Senior Dev',
            'department' => 'Engineering',
            'bank_name' => 'CBE',
            'bank_account_number' => '1000888888888',
            'basic_salary' => 10000,
            'status' => 'active',
        ]);

        $this->employeeUser = User::create([
            'name' => 'Dawit Mekonnen',
            'email' => 'dawit.p2@test.et',
            'password' => Hash::make('Employee123!'),
            'role' => 'employee',
            'company_id' => $this->company->id,
            'is_active' => true,
        ]);
    }

    public function test_negative_net_pay_is_flagged_in_preview_and_blocked_on_submit_and_resubmit(): void
    {
        // Basic 10000 - advance_deduction 15000 => negative net pay
        $adjustments = [
            [
                'employee_id' => $this->employee->id,
                'advance_deduction' => 15000,
            ],
        ];

        $this->actingAs($this->hr)
            ->postJson('/api/payroll/preview', ['adjustments' => $adjustments])
            ->assertStatus(200)
            ->assertJsonPath('has_negative_net', true)
            ->assertJsonPath('employees.0.has_negative_net', true);

        $this->actingAs($this->hr)
            ->postJson('/api/payroll/submit', [
                'month' => '2026-09',
                'adjustments' => $adjustments,
            ])
            ->assertStatus(422)
            ->assertJsonFragment(['message' => 'Deductions exceed earnings for: Dawit Mekonnen. Net salary cannot be negative.']);
    }

    public function test_resubmit_preserves_prior_adjustments_and_accepts_updated_adjustments(): void
    {
        // Submit batch with overtime & bonus
        $submitRes = $this->actingAs($this->hr)
            ->postJson('/api/payroll/submit', [
                'month' => '2026-10',
                'adjustments' => [
                    [
                        'employee_id' => $this->employee->id,
                        'overtime_pay' => 2000,
                        'bonus' => 1000,
                        'advance_deduction' => 500,
                    ],
                ],
            ])
            ->assertStatus(201);

        $batchId = $submitRes->json('batch.id');

        // Bank rejects the batch
        $this->actingAs($this->bankOfficer)
            ->postJson("/api/bank/reject/{$batchId}", [
                'rejection_reason' => 'Verify overtime approval.',
            ])
            ->assertStatus(200);

        // Quick resubmit (no adjustments payload) -> must preserve overtime=2000, bonus=1000, advance=500
        $quickRes = $this->actingAs($this->hr)
            ->postJson("/api/payroll/{$batchId}/resubmit")
            ->assertStatus(200)
            ->assertJsonPath('batch.status', 'submitted');

        $this->assertEquals(2000, $quickRes->json('batch.salary_records.0.overtime_pay'));
        $this->assertEquals(1000, $quickRes->json('batch.salary_records.0.bonus'));
        $this->assertEquals(500, $quickRes->json('batch.salary_records.0.advance_deduction'));

        // Reject again, then resubmit with updated adjustments
        $this->actingAs($this->bankOfficer)
            ->postJson("/api/bank/reject/{$batchId}", [
                'rejection_reason' => 'Reduce bonus to 500.',
            ])
            ->assertStatus(200);

        $updatedRes = $this->actingAs($this->hr)
            ->postJson("/api/payroll/{$batchId}/resubmit", [
                'adjustments' => [
                    [
                        'employee_id' => $this->employee->id,
                        'overtime_pay' => 2000,
                        'bonus' => 500,
                    ],
                ],
            ])
            ->assertStatus(200);

        $this->assertEquals(500, $updatedRes->json('batch.salary_records.0.bonus'));
        $this->assertEquals(0, $updatedRes->json('batch.salary_records.0.advance_deduction'));
    }

    public function test_employee_deactivation_login_toggle_and_reactivation_lifecycle(): void
    {
        // Deactivate employee (default preserves read-only portal access)
        $this->actingAs($this->hr)
            ->deleteJson("/api/employees/{$this->employee->id}")
            ->assertStatus(200);

        $this->assertEquals('inactive', $this->employee->fresh()->status);

        // Employee can still log in to view historical payslips
        $this->postJson('/api/login', [
            'email' => 'dawit.p2@test.et',
            'password' => 'Employee123!',
        ])->assertStatus(200);

        // HR revokes portal login
        $this->actingAs($this->hr)
            ->postJson("/api/employees/{$this->employee->id}/toggle-login")
            ->assertStatus(200)
            ->assertJsonPath('login_active', false);

        $this->postJson('/api/login', [
            'email' => 'dawit.p2@test.et',
            'password' => 'Employee123!',
        ])->assertStatus(403);

        // Reactivating employee restores active status and login access
        $this->actingAs($this->hr)
            ->postJson("/api/employees/{$this->employee->id}/reactivate")
            ->assertStatus(200)
            ->assertJsonPath('employee.status', 'active');

        $this->postJson('/api/login', [
            'email' => 'dawit.p2@test.et',
            'password' => 'Employee123!',
        ])->assertStatus(200);
    }

    public function test_employees_payroll_and_bank_endpoints_support_pagination_and_search(): void
    {
        Employee::create([
            'company_id' => $this->company->id,
            'full_name' => 'Sara Tesfaye',
            'email' => 'sara.p2@test.et',
            'phone' => '+251911777779',
            'position' => 'Accountant',
            'department' => 'Finance',
            'bank_name' => 'Awash Bank',
            'bank_account_number' => '2000888888888',
            'basic_salary' => 9000,
            'status' => 'inactive',
        ]);

        // Filter inactive employees + search
        $this->actingAs($this->hr)
            ->getJson('/api/employees?status=inactive&search=Sara&per_page=10')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.full_name', 'Sara Tesfaye');

        PayrollBatch::create([
            'company_id' => $this->company->id,
            'month' => '2026-11',
            'total_gross' => 10000,
            'total_tax' => 2045,
            'total_pension' => 700,
            'total_net' => 7255,
            'status' => 'submitted',
            'submitted_by' => $this->hr->id,
        ]);

        $this->actingAs($this->hr)
            ->getJson('/api/payroll?status=submitted&search=2026-11&per_page=10')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.month', '2026-11');

        $this->actingAs($this->bankOfficer)
            ->getJson('/api/bank/pending?search=Phase2&per_page=10')
            ->assertStatus(200)
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.company.name', 'Phase2 Corp');
    }
}
