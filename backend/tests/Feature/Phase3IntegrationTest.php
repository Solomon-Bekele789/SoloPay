<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Company;
use App\Models\Employee;
use App\Models\PayrollBatch;
use App\Models\SmsLog;
use App\Models\TransactionLog;
use App\Models\User;
use App\Services\Bank\BankGatewayInterface;
use App\Services\Bank\BankManager;
use Database\Seeders\TaxBracketSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class Phase3IntegrationTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;
    private User $hr;
    private User $bankOfficer;
    private User $admin;
    private Employee $employee1;
    private Employee $employee2;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(TaxBracketSeeder::class);

        $this->company = Company::create([
            'name' => 'Phase3 Corp',
            'tin_number' => '8888888888',
            'industry' => 'Tech',
            'city' => 'Addis Ababa',
            'address' => 'Bole',
            'phone' => '+251911888888',
            'email' => 'phase3@test.et',
            'bank_name' => 'CBE',
            'bank_account_number' => '1000888888881',
            'status' => 'active',
        ]);

        $this->hr = User::create([
            'name' => 'HR Phase3',
            'email' => 'hr.p3@test.et',
            'password' => Hash::make('Password123!'),
            'role' => 'hr',
            'company_id' => $this->company->id,
        ]);

        $this->bankOfficer = User::create([
            'name' => 'Bank P3',
            'email' => 'bank.p3@test.et',
            'password' => Hash::make('Password123!'),
            'role' => 'bank_officer',
        ]);

        $this->admin = User::create([
            'name' => 'Admin P3',
            'email' => 'admin.p3@test.et',
            'password' => Hash::make('Password123!'),
            'role' => 'admin',
        ]);

        $this->employee1 = Employee::create([
            'company_id' => $this->company->id,
            'full_name' => 'Emp One',
            'email' => 'emp1.p3@test.et',
            'phone' => '+251911888801',
            'position' => 'Dev',
            'department' => 'IT',
            'bank_name' => 'CBE',
            'bank_account_number' => '1000111111111',
            'basic_salary' => 12000,
            'status' => 'active',
        ]);

        $this->employee2 = Employee::create([
            'company_id' => $this->company->id,
            'full_name' => 'Emp Two',
            'email' => 'emp2.p3@test.et',
            'phone' => '+251911888802',
            'position' => 'QA',
            'department' => 'IT',
            'bank_name' => 'Awash Bank',
            'bank_account_number' => '2000222222222',
            'basic_salary' => 10000,
            'status' => 'active',
        ]);
    }

    public function test_bank_manager_drivers_and_http_api_disbursement(): void
    {
        $manager = new BankManager();

        $batch = PayrollBatch::create([
            'company_id' => $this->company->id,
            'month' => '2026-12',
            'total_gross' => 12000,
            'total_tax' => 2500,
            'total_pension' => 840,
            'total_net' => 8660,
            'status' => 'submitted',
            'bank_reference' => 'TXN-TEST',
        ]);

        $record = $batch->salaryRecords()->create([
            'employee_id' => $this->employee1->id,
            'basic_salary' => 12000,
            'gross_salary' => 12000,
            'income_tax' => 2500,
            'employee_pension' => 840,
            'employer_pension' => 1320,
            'net_salary' => 8660,
        ]);

        // Simulated driver
        $sim = $manager->transfer($record, $batch, 'simulated');
        $this->assertTrue($sim['success']);
        $this->assertEquals('simulated', $sim['status']);

        // Unconfigured CBE driver fails cleanly without throwing
        config(['bank.drivers.cbe.base_url' => '', 'bank.drivers.cbe.api_key' => '']);
        $unconfigured = $manager->transfer($record, $batch, 'cbe');
        $this->assertFalse($unconfigured['success']);
        $this->assertEquals('failed', $unconfigured['status']);

        // Configured CBE driver with faked HTTP succeeds
        Http::fake([
            'https://cbe.example.test/transfers' => Http::response([
                'status' => 'success',
                'reference' => 'CBE-REF-999',
            ], 200),
        ]);

        config([
            'bank.drivers.cbe.base_url' => 'https://cbe.example.test',
            'bank.drivers.cbe.api_key' => 'secret-token',
        ]);
        $freshManager = new BankManager();
        $live = $freshManager->transfer($record, $batch, 'cbe');
        $this->assertTrue($live['success']);
        $this->assertEquals('CBE-REF-999', $live['reference']);

        $this->expectException(\InvalidArgumentException::class);
        $freshManager->driver('unknown_bank');
    }

    public function test_bank_approval_handles_partial_failure_and_retries_only_failed_records(): void
    {
        $batchRes = $this->actingAs($this->hr)
            ->postJson('/api/payroll/submit', ['month' => '2026-12'])
            ->assertStatus(201);

        $batchId = $batchRes->json('batch.id');

        // Fake BankManager where Emp Two fails on first attempt, then succeeds on retry
        $attempt = 0;
        $fakeManager = new class($attempt) extends BankManager {
            public function __construct(public int &$attempt) {}
            public function transfer($record, $batch, ?string $driver = null): array
            {
                $this->attempt++;
                if ($record->employee->full_name === 'Emp Two' && $this->attempt <= 2) {
                    return [
                        'success' => false,
                        'provider' => 'cbe',
                        'reference' => 'PAY-FAIL-' . $this->attempt,
                        'status' => 'failed',
                        'raw' => ['error' => 'Temporary timeout'],
                        'error' => 'Temporary timeout',
                    ];
                }
                return [
                    'success' => true,
                    'provider' => 'cbe',
                    'reference' => 'PAY-OK-' . $this->attempt,
                    'status' => 'success',
                    'raw' => ['ok' => true],
                    'error' => null,
                ];
            }
        };

        $this->app->instance(BankManager::class, $fakeManager);

        $approveRes = $this->actingAs($this->bankOfficer)
            ->postJson("/api/bank/approve/{$batchId}")
            ->assertStatus(200)
            ->assertJsonPath('paid_count', 1)
            ->assertJsonPath('failed_count', 1);

        $records = collect($approveRes->json('batch.salary_records'));
        $this->assertEquals('paid', $records->firstWhere('employee.full_name', 'Emp One')['payment_status']);
        $this->assertEquals('failed', $records->firstWhere('employee.full_name', 'Emp Two')['payment_status']);

        // Retry failed transfers -> only Emp Two should be retried and now marked paid
        $retryRes = $this->actingAs($this->bankOfficer)
            ->postJson("/api/bank/retry/{$batchId}")
            ->assertStatus(200)
            ->assertJsonPath('retried_paid', 1)
            ->assertJsonPath('retried_failed', 0);

        $retriedRecords = collect($retryRes->json('batch.salary_records'));
        $this->assertEquals('paid', $retriedRecords->firstWhere('employee.full_name', 'Emp Two')['payment_status']);
    }

    public function test_draft_payroll_save_update_promote_and_delete(): void
    {
        $draftRes = $this->actingAs($this->hr)
            ->postJson('/api/payroll/draft', [
                'month' => '2027-01',
                'adjustments' => [
                    ['employee_id' => $this->employee1->id, 'bonus' => 1500],
                ],
            ])
            ->assertStatus(201)
            ->assertJsonPath('batch.status', 'draft');

        $draftId = $draftRes->json('batch.id');

        $this->actingAs($this->hr)
            ->putJson("/api/payroll/{$draftId}", [
                'month' => '2027-01',
                'adjustments' => [
                    ['employee_id' => $this->employee1->id, 'bonus' => 2500],
                ],
            ])
            ->assertStatus(200);

        // Submitting for the same month promotes the draft to submitted
        $submitRes = $this->actingAs($this->hr)
            ->postJson('/api/payroll/submit', [
                'month' => '2027-01',
                'adjustments' => [
                    ['employee_id' => $this->employee1->id, 'bonus' => 2500],
                ],
            ])
            ->assertStatus(201)
            ->assertJsonPath('batch.id', $draftId)
            ->assertJsonPath('batch.status', 'submitted');

        // Create and delete a second draft
        $draft2 = $this->actingAs($this->hr)
            ->postJson('/api/payroll/draft', ['month' => '2027-02'])
            ->assertStatus(201);

        $this->actingAs($this->hr)
            ->deleteJson('/api/payroll/' . $draft2->json('batch.id'))
            ->assertStatus(200);

        $this->assertDatabaseMissing('payroll_batches', ['id' => $draft2->json('batch.id')]);
    }

    public function test_suspended_company_blocks_hr_writes_and_admin_oversight_works(): void
    {
        // Admin suspends company
        $this->actingAs($this->admin)
            ->postJson("/api/admin/companies/{$this->company->id}/toggle-status")
            ->assertStatus(200)
            ->assertJsonPath('company.status', 'suspended');

        // HR write routes are blocked with 403
        $this->actingAs($this->hr)
            ->postJson('/api/payroll/submit', ['month' => '2027-03'])
            ->assertStatus(403);

        $this->actingAs($this->hr)
            ->postJson('/api/employees', [
                'full_name' => 'Blocked Emp',
                'email' => 'blocked@test.et',
                'phone' => '+251911000999',
                'position' => 'Dev',
                'department' => 'IT',
                'bank_name' => 'CBE',
                'bank_account_number' => '1000999000999',
                'basic_salary' => 8000,
            ])
            ->assertStatus(403);

        // HR read routes remain accessible
        $this->actingAs($this->hr)
            ->getJson('/api/employees')
            ->assertStatus(200);

        // Admin oversight endpoints: companies, audit logs, sms logs (retry), transaction logs (masked)
        $this->actingAs($this->admin)
            ->getJson('/api/admin/companies?status=suspended')
            ->assertStatus(200)
            ->assertJsonPath('total', 1);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/audit-logs')
            ->assertStatus(200)
            ->assertJsonPath('data.0.action', 'admin_suspend_company');

        $sms = SmsLog::create([
            'phone' => '+251911888801',
            'message' => 'Test salary SMS',
            'status' => 'failed',
            'provider' => 'log',
        ]);

        $this->actingAs($this->admin)
            ->postJson("/api/admin/sms-logs/{$sms->id}/retry")
            ->assertStatus(200);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/sms-logs')
            ->assertStatus(200)
            ->assertJsonPath('total', 1);

        $batch = PayrollBatch::create([
            'company_id' => $this->company->id,
            'month' => '2026-11',
            'total_gross' => 12000,
            'total_tax' => 2500,
            'total_pension' => 840,
            'total_net' => 8660,
            'status' => 'processed',
        ]);

        $rec = $batch->salaryRecords()->create([
            'employee_id' => $this->employee1->id,
            'basic_salary' => 12000,
            'gross_salary' => 12000,
            'income_tax' => 2500,
            'employee_pension' => 840,
            'employer_pension' => 1320,
            'net_salary' => 8660,
        ]);

        TransactionLog::create([
            'salary_record_id' => $rec->id,
            'reference' => 'PAY-MASK-01',
            'amount' => 8660,
            'from_account' => '1000888888881',
            'to_account' => '1000111111111',
            'status' => 'simulated',
        ]);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/transaction-logs')
            ->assertStatus(200)
            ->assertJsonPath('data.0.from_account_masked', '*********8881')
            ->assertJsonPath('data.0.to_account_masked', '*********1111');
    }
}
