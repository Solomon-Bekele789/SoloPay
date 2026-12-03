<?php

namespace Tests\Feature;

use App\Jobs\SendSalaryDisbursementSms;
use App\Models\Company;
use App\Models\Employee;
use App\Models\User;
use Database\Seeders\TaxBracketSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class PayrollWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;
    private User $hr;
    private User $bankOfficer;
    private User $empUser;
    private Employee $employee;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(TaxBracketSeeder::class);

        $this->company = Company::create([
            'name' => 'Workflow Corp',
            'tin_number' => '5050505050',
            'industry' => 'Manufacturing',
            'city' => 'Addis Ababa',
            'address' => 'Kaliti',
            'phone' => '+251911505050',
            'email' => 'workflow@test.et',
            'bank_name' => 'Commercial Bank of Ethiopia',
            'bank_account_number' => '1000505050505',
        ]);

        $this->hr = User::create([
            'name' => 'HR Workflow',
            'email' => 'hr@workflow.et',
            'password' => Hash::make('Pass12345!'),
            'role' => 'hr',
            'company_id' => $this->company->id,
        ]);

        $this->bankOfficer = User::create([
            'name' => 'Officer Workflow',
            'email' => 'bank@workflow.et',
            'password' => Hash::make('Pass12345!'),
            'role' => 'bank_officer',
        ]);

        $this->employee = Employee::create([
            'company_id' => $this->company->id,
            'full_name' => 'Selamawit Bekele',
            'email' => 'selam@workflow.et',
            'phone' => '+251911505051',
            'position' => 'Plant Supervisor',
            'department' => 'Operations',
            'bank_name' => 'Commercial Bank of Ethiopia',
            'bank_account_number' => '1000505050999',
            'basic_salary' => 15000,
            'transport_allowance' => 2000,
            'housing_allowance' => 3000,
            'position_allowance' => 1000,
            'status' => 'active',
        ]);

        $this->empUser = User::create([
            'name' => 'Selamawit Bekele',
            'email' => 'selam@workflow.et',
            'password' => Hash::make('Pass12345!'),
            'role' => 'employee',
            'company_id' => $this->company->id,
        ]);
    }

    public function test_full_payroll_end_to_end_lifecycle(): void
    {
        Queue::fake();

        $adjustments = [
            [
                'employee_id' => $this->employee->id,
                'overtime_pay' => 1500,
                'bonus' => 2500,
                'advance_deduction' => 1000,
                'unpaid_leave_deduction' => 500,
            ],
        ];

        // 1. Preview
        $preview = $this->actingAs($this->hr)
            ->postJson('/api/payroll/preview', ['adjustments' => $adjustments])
            ->assertStatus(200)
            ->assertJsonPath('has_negative_net', false);

        $this->assertEquals(25000, $preview->json('total_gross'));
        $this->assertEquals(7250, $preview->json('total_tax'));
        $this->assertEquals(1050, $preview->json('total_pension'));
        $this->assertEquals(15200, $preview->json('total_net'));

        // 2. Submit
        $submit = $this->actingAs($this->hr)
            ->postJson('/api/payroll/submit', [
                'month' => '2026-10',
                'adjustments' => $adjustments,
            ])
            ->assertStatus(201)
            ->assertJsonPath('batch.status', 'submitted');

        $batchId = $submit->json('batch.id');

        // 3. Duplicate submission for same month blocked
        $this->actingAs($this->hr)
            ->postJson('/api/payroll/submit', ['month' => '2026-10'])
            ->assertStatus(422);

        // 4. Bank approves -> creates transaction log, SMS log, dispatches SMS job
        $this->actingAs($this->bankOfficer)
            ->postJson("/api/bank/approve/{$batchId}")
            ->assertStatus(200)
            ->assertJsonPath('paid_count', 1)
            ->assertJsonPath('failed_count', 0)
            ->assertJsonPath('batch.status', 'processed');

        Queue::assertPushed(SendSalaryDisbursementSms::class, 1);
        $this->assertDatabaseHas('transaction_logs', ['status' => 'simulated', 'amount' => 15200]);
        $this->assertDatabaseHas('sms_logs', ['phone' => '+251911505051']);

        // 5. Appears in bank history
        $this->actingAs($this->bankOfficer)
            ->getJson('/api/bank/history')
            ->assertStatus(200)
            ->assertJsonPath('total', 1);

        // 6. Employee sees paid payslip with batch month
        $this->actingAs($this->empUser)
            ->getJson('/api/employee/me')
            ->assertStatus(200)
            ->assertJsonPath('salary_records.0.payment_status', 'paid')
            ->assertJsonPath('salary_records.0.payroll_batch.month', '2026-10');
    }

    public function test_bank_reject_requires_reason_and_updates_batch_status(): void
    {
        $submit = $this->actingAs($this->hr)
            ->postJson('/api/payroll/submit', ['month' => '2026-11'])
            ->assertStatus(201);

        $batchId = $submit->json('batch.id');

        $this->actingAs($this->bankOfficer)
            ->postJson("/api/bank/reject/{$batchId}", [])
            ->assertStatus(422);

        $this->actingAs($this->bankOfficer)
            ->postJson("/api/bank/reject/{$batchId}", [
                'rejection_reason' => 'Insufficient balance.',
            ])
            ->assertStatus(200)
            ->assertJsonPath('batch.status', 'bank_rejected')
            ->assertJsonPath('batch.rejection_reason', 'Insufficient balance.');
    }
}
