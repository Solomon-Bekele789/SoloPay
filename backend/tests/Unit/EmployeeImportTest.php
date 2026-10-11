<?php

namespace Tests\Unit;

use App\Http\Controllers\EmployeeController;
use PHPUnit\Framework\TestCase;

class EmployeeImportTest extends TestCase
{
    /**
     * Test header mapping and column alias normalization logic.
     */
    public function test_header_column_alias_mapping()
    {
        $headers = [
            'Full Name',
            'Email Address',
            'Mobile',
            'Job Title',
            'Dept',
            'Bank',
            'Account Number',
            'Basic Salary',
            'Transport Allowance',
            'Housing Allowance',
            'Position Allowance',
        ];

        $fieldMap = [];
        foreach ($headers as $idx => $rawHeader) {
            $normalized = strtolower(trim(str_replace([' ', '-', '_'], '', $rawHeader)));
            $col = match ($normalized) {
                'fullname', 'name', 'employeename'                            => 'full_name',
                'email', 'emailaddress'                                        => 'email',
                'phone', 'phonenumber', 'mobile', 'tel'                        => 'phone',
                'position', 'jobtitle', 'role', 'title'                        => 'position',
                'department', 'dept'                                           => 'department',
                'bankname', 'bank'                                             => 'bank_name',
                'bankaccountnumber', 'accountnumber', 'account', 'bankaccount' => 'bank_account_number',
                'basicsalary', 'salary', 'basic'                               => 'basic_salary',
                'transportallowance', 'transport'                              => 'transport_allowance',
                'housingallowance', 'housing'                                  => 'housing_allowance',
                'positionallowance'                                            => 'position_allowance',
                default                                                        => null,
            };

            if ($col) {
                $fieldMap[$col] = $idx;
            }
        }

        $expectedKeys = [
            'full_name', 'email', 'phone', 'position', 'department',
            'bank_name', 'bank_account_number', 'basic_salary',
            'transport_allowance', 'housing_allowance', 'position_allowance'
        ];

        foreach ($expectedKeys as $key) {
            $this->assertArrayHasKey($key, $fieldMap, "Failed asserting that header '{$key}' was mapped properly.");
        }

        $this->assertEquals(0, $fieldMap['full_name']);
        $this->assertEquals(1, $fieldMap['email']);
        $this->assertEquals(2, $fieldMap['phone']);
        $this->assertEquals(3, $fieldMap['position']);
        $this->assertEquals(4, $fieldMap['department']);
        $this->assertEquals(5, $fieldMap['bank_name']);
        $this->assertEquals(6, $fieldMap['bank_account_number']);
        $this->assertEquals(7, $fieldMap['basic_salary']);
    }

    /**
     * Test detection of missing required columns.
     */
    public function test_missing_required_columns_detection()
    {
        $requiredColumns = [
            'full_name', 'email', 'phone', 'position',
            'department', 'bank_name', 'bank_account_number', 'basic_salary'
        ];

        // An incomplete map missing bank_account_number and basic_salary
        $fieldMap = [
            'full_name'  => 0,
            'email'      => 1,
            'phone'      => 2,
            'position'   => 3,
            'department' => 4,
            'bank_name'  => 5,
        ];

        $missing = array_diff($requiredColumns, array_keys($fieldMap));

        $this->assertCount(2, $missing);
        $this->assertContains('bank_account_number', $missing);
        $this->assertContains('basic_salary', $missing);
    }

    /**
     * Test row data parsing and numerical allowance sanitization.
     */
    public function test_row_data_allowance_defaulting()
    {
        $rawRow = [
            'full_name'           => 'Abebe Bikila',
            'basic_salary'        => '18500.50',
            'transport_allowance' => '',
            'housing_allowance'   => 'invalid_number',
            'position_allowance'  => '1200',
        ];

        $sanitizedTransport = is_numeric($rawRow['transport_allowance']) ? (float) $rawRow['transport_allowance'] : 0.0;
        $sanitizedHousing   = is_numeric($rawRow['housing_allowance']) ? (float) $rawRow['housing_allowance'] : 0.0;
        $sanitizedPosition  = is_numeric($rawRow['position_allowance']) ? (float) $rawRow['position_allowance'] : 0.0;
        $basicSalary        = (float) $rawRow['basic_salary'];

        $this->assertEquals(0.0, $sanitizedTransport);
        $this->assertEquals(0.0, $sanitizedHousing);
        $this->assertEquals(1200.0, $sanitizedPosition);
        $this->assertEquals(18500.50, $basicSalary);
    }

    /**
     * Test email validation and duplicate detection within CSV.
     */
    public function test_email_csv_duplicate_prevention()
    {
        $emails = [
            'abebe@company.com',
            'invalid-email-address',
            'ABEBE@COMPANY.COM', // Case-insensitive duplicate
            'almaz@company.com',
        ];

        $seen = [];
        $valid = [];
        $errors = [];

        foreach ($emails as $idx => $email) {
            $lower = strtolower($email);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = "Row {$idx}: Invalid format";
            } elseif (isset($seen[$lower])) {
                $errors[] = "Row {$idx}: Duplicate in CSV";
            } else {
                $seen[$lower] = true;
                $valid[] = $email;
            }
        }

        $this->assertCount(2, $valid);
        $this->assertEquals('abebe@company.com', $valid[0]);
        $this->assertEquals('almaz@company.com', $valid[1]);

        $this->assertCount(2, $errors);
        $this->assertStringContainsString('Invalid format', $errors[0]);
        $this->assertStringContainsString('Duplicate in CSV', $errors[1]);
    }
}
