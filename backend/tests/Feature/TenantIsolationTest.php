<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\Employee;
use App\Models\PayrollBatch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class TenantIsolationTest extends TestCase
{
    use RefreshDatabase;

    private Company $companyA;
    private Company $companyB;
    private User $hrA;
    private User $hrB;
    private Employee $empB;
    private PayrollBatch $batchB;

    protected function setUp(): void
    {
        parent::setUp();

        $this->companyA = Company::create([
            'name' => 'Alpha PLC',
            'tin_number' => '1000000001',
            'industry' => 'Tech',
            'city' => 'Addis Ababa',
            'address' => 'Bole',
            'phone' => '+251911100001',
            'email' => 'alpha@test.et',
        ]);

        $this->companyB = Company::create([
            'name' => 'Beta PLC',
            'tin_number' => '1000000002',
            'industry' => 'Trade',
            'city' => 'Addis Ababa',
            'address' => 'Merkato',
            'phone' => '+251911100002',
            'email' => 'beta@test.et',
        ]);

        $this->hrA = User::create([
            'name' => 'HR Alpha',
            'email' => 'hr@alpha.et',
            'password' => Hash::make('Pass12345!'),
            'role' => 'hr',
            'company_id' => $this->companyA->id,
        ]);

        $this->hrB = User::create([
            'name' => 'HR Beta',
            'email' => 'hr@beta.et',
            'password' => Hash::make('Pass12345!'),
            'role' => 'hr',
            'company_id' => $this->companyB->id,
        ]);

        $this->empB = Employee::create([
            'company_id' => $this->companyB->id,
            'full_name' => 'Beta Worker',
            'email' => 'worker@beta.et',
            'phone' => '+251911200002',
            'position' => 'Sales',
            'department' => 'Retail',
            'bank_name' => 'Awash Bank',
            'bank_account_number' => '2000111222333',
            'basic_salary' => 9000,
            'status' => 'active',
        ]);

        $this->batchB = PayrollBatch::create([
            'company_id' => $this->companyB->id,
            'month' => '2026-08',
            'total_gross' => 9000,
            'total_tax' => 1745,
            'total_pension' => 630,
            'total_net' => 6625,
            'status' => 'draft',
            'submitted_by' => $this->hrB->id,
        ]);
    }

    public function test_hr_a_cannot_access_or_mutate_company_b(): void
    {
        $this->actingAs($this->hrA)
            ->getJson("/api/companies/{$this->companyB->id}")
            ->assertStatus(403);

        $this->actingAs($this->hrA)
            ->putJson("/api/companies/{$this->companyB->id}", ['name' => 'Hijacked'])
            ->assertStatus(403);

        $this->assertEquals('Beta PLC', $this->companyB->fresh()->name);
    }

    public function test_hr_a_cannot_access_or_mutate_company_b_employees(): void
    {
        $this->actingAs($this->hrA)
            ->getJson("/api/employees/{$this->empB->id}")
            ->assertStatus(403);

        $this->actingAs($this->hrA)
            ->putJson("/api/employees/{$this->empB->id}", ['basic_salary' => 1])
            ->assertStatus(403);

        $this->actingAs($this->hrA)
            ->deleteJson("/api/employees/{$this->empB->id}")
            ->assertStatus(403);

        $this->actingAs($this->hrA)
            ->postJson("/api/employees/{$this->empB->id}/reactivate")
            ->assertStatus(403);

        $this->actingAs($this->hrA)
            ->postJson("/api/employees/{$this->empB->id}/toggle-login")
            ->assertStatus(403);
    }

    public function test_hr_a_cannot_view_modify_resubmit_or_export_company_b_payroll(): void
    {
        $this->actingAs($this->hrA)
            ->getJson("/api/payroll/{$this->batchB->id}")
            ->assertStatus(403);

        $this->actingAs($this->hrA)
            ->putJson("/api/payroll/{$this->batchB->id}", ['month' => '2026-09'])
            ->assertStatus(403);

        $this->actingAs($this->hrA)
            ->deleteJson("/api/payroll/{$this->batchB->id}")
            ->assertStatus(403);

        $this->batchB->update(['status' => 'bank_rejected']);

        $this->actingAs($this->hrA)
            ->postJson("/api/payroll/{$this->batchB->id}/resubmit")
            ->assertStatus(403);

        $this->actingAs($this->hrA)->get("/api/payroll/{$this->batchB->id}/export/register")->assertStatus(403);
        $this->actingAs($this->hrA)->get("/api/payroll/{$this->batchB->id}/export/era-tax")->assertStatus(403);
        $this->actingAs($this->hrA)->get("/api/payroll/{$this->batchB->id}/export/pension")->assertStatus(403);
        $this->actingAs($this->hrA)->get("/api/payroll/{$this->batchB->id}/export/bank-disbursement")->assertStatus(403);
    }
}
