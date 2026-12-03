<?php

namespace Tests\Feature;

use App\Mail\EmployeeWelcomeMail;
use App\Models\Company;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class EmployeeLifecycleTest extends TestCase
{
    use RefreshDatabase;

    private Company $company;
    private User $hr;

    protected function setUp(): void
    {
        parent::setUp();

        $this->company = Company::create([
            'name' => 'Lifecycle PLC',
            'tin_number' => '1212121212',
            'industry' => 'Tech',
            'city' => 'Addis Ababa',
            'address' => 'Bole',
            'phone' => '+251911121212',
            'email' => 'hr@lifecycle.et',
        ]);

        $this->hr = User::create([
            'name' => 'HR Lifecycle',
            'email' => 'hr@lifecycle.et',
            'password' => Hash::make('Pass12345!'),
            'role' => 'hr',
            'company_id' => $this->company->id,
        ]);
    }

    public function test_create_employee_auto_provisions_user_and_queues_welcome_mail(): void
    {
        Mail::fake();

        $res = $this->actingAs($this->hr)
            ->postJson('/api/employees', [
                'full_name' => 'Kebe Tola',
                'email' => 'kebe@lifecycle.et',
                'phone' => '+251911334455',
                'position' => 'Developer',
                'department' => 'Engineering',
                'bank_name' => 'Commercial Bank of Ethiopia',
                'bank_account_number' => '1000555666777',
                'basic_salary' => 16000,
                'transport_allowance' => 1500,
            ])
            ->assertStatus(201);

        $this->assertDatabaseHas('employees', [
            'id' => $res->json('employee.id'),
            'company_id' => $this->company->id,
            'email' => 'kebe@lifecycle.et',
        ]);

        $this->assertDatabaseHas('users', [
            'email' => 'kebe@lifecycle.et',
            'role' => 'employee',
            'company_id' => $this->company->id,
            'must_change_password' => true,
        ]);

        Mail::assertSent(EmployeeWelcomeMail::class, fn ($mail) => $mail->hasTo('kebe@lifecycle.et'));
    }

    public function test_download_csv_template_returns_utf8_bom_and_required_headers(): void
    {
        $res = $this->actingAs($this->hr)
            ->get('/api/employees/template')
            ->assertStatus(200);

        $content = $res->streamedContent();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $content);
        $this->assertStringContainsString('full_name,email,phone,position,department,bank_name,bank_account_number,basic_salary', $content);
    }

    public function test_bulk_csv_import_handles_alias_headers_and_skips_invalid_rows(): void
    {
        Mail::fake();

        $csv = implode("\n", [
            'Full Name,Email Address,Mobile,Job Title,Dept,Bank,Account Number,Basic Salary,Transport',
            'Abebe Bikila,abebe.import@lifecycle.et,+251911000111,Accountant,Finance,CBE,1000111222333,18000,1500',
            'Bad Email,not-an-email,+251911000112,Analyst,Ops,CBE,1000111222334,12000,0',
            'Dup Email,ABEBE.IMPORT@LIFECYCLE.ET,+251911000113,Clerk,Ops,CBE,1000111222335,10000,0',
            'Almaz Ayana,almaz.import@lifecycle.et,+251911000114,Designer,Product,Dashen,5100111222336,15000,1000',
        ]);

        $file = UploadedFile::fake()->createWithContent('employees.csv', $csv);

        $res = $this->actingAs($this->hr)
            ->post('/api/employees/import', ['file' => $file])
            ->assertStatus(200)
            ->assertJsonPath('imported_count', 2)
            ->assertJsonPath('skipped_count', 2);

        $this->assertCount(2, $res->json('errors'));
        $this->assertDatabaseHas('employees', ['email' => 'abebe.import@lifecycle.et', 'company_id' => $this->company->id]);
        $this->assertDatabaseHas('employees', ['email' => 'almaz.import@lifecycle.et', 'company_id' => $this->company->id]);
        $this->assertEquals(2, Employee::where('company_id', $this->company->id)->count());
    }

    public function test_bulk_csv_import_rejects_missing_required_columns(): void
    {
        $csv = "Full Name,Email\nAbebe,abebe@test.et\n";
        $file = UploadedFile::fake()->createWithContent('missing.csv', $csv);

        $this->actingAs($this->hr)
            ->postJson('/api/employees/import', ['file' => $file])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'missing_columns']);
    }
}
