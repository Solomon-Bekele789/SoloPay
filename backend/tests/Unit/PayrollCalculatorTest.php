<?php

namespace Tests\Unit;

use App\Services\PayrollCalculator;
use Tests\TestCase;

class PayrollCalculatorTest extends TestCase
{
    private PayrollCalculator $calculator;

    protected function setUp(): void
    {
        parent::setUp();
        $this->calculator = new PayrollCalculator();
    }

    /**
     * Test Tier 1: Income <= 600 ETB (0% tax rate).
     */
    public function test_tax_bracket_tier_1_exempt()
    {
        $result = $this->calculator->calculate(basicSalary: 600);

        $this->assertEquals(600, $result['gross_salary']);
        $this->assertEquals(600, $result['taxable_income']);
        $this->assertEquals(0, $result['income_tax']);
        $this->assertEquals(42, $result['employee_pension']); // 7% of 600 = 42
        $this->assertEquals(66, $result['employer_pension']); // 11% of 600 = 66
        $this->assertEquals(558, $result['net_salary']);      // 600 - 0 - 42 = 558
    }

    /**
     * Test Tier 2: 601 - 1,650 ETB (10% tax rate, deduction 60 ETB).
     * Taxable: 1,000 ETB -> Tax: (1000 * 0.10) - 60 = 40 ETB.
     */
    public function test_tax_bracket_tier_2_10_percent()
    {
        $result = $this->calculator->calculate(basicSalary: 1000);

        $this->assertEquals(1000, $result['gross_salary']);
        $this->assertEquals(40, $result['income_tax']);
        $this->assertEquals(70, $result['employee_pension']); // 7% of 1000 = 70
        $this->assertEquals(890, $result['net_salary']);      // 1000 - 40 - 70 = 890
    }

    /**
     * Test Tier 3: 1,651 - 3,200 ETB (15% tax rate, deduction 142.50 ETB).
     * Taxable: 2,500 ETB -> Tax: (2500 * 0.15) - 142.50 = 232.50 ETB.
     */
    public function test_tax_bracket_tier_3_15_percent()
    {
        $result = $this->calculator->calculate(basicSalary: 2500);

        $this->assertEquals(232.50, $result['income_tax']);
        $this->assertEquals(175, $result['employee_pension']); // 7% of 2500 = 175
        $this->assertEquals(2092.50, $result['net_salary']);
    }

    /**
     * Test Tier 4: 3,201 - 5,250 ETB (20% tax rate, deduction 302.50 ETB).
     * Taxable: 4,000 ETB -> Tax: (4000 * 0.20) - 302.50 = 497.50 ETB.
     */
    public function test_tax_bracket_tier_4_20_percent()
    {
        $result = $this->calculator->calculate(basicSalary: 4000);

        $this->assertEquals(497.50, $result['income_tax']);
        $this->assertEquals(280, $result['employee_pension']); // 7% of 4000 = 280
        $this->assertEquals(3222.50, $result['net_salary']);
    }

    /**
     * Test Tier 5: 5,251 - 7,800 ETB (25% tax rate, deduction 565 ETB).
     * Taxable: 6,000 ETB -> Tax: (6000 * 0.25) - 565 = 935 ETB.
     */
    public function test_tax_bracket_tier_5_25_percent()
    {
        $result = $this->calculator->calculate(basicSalary: 6000);

        $this->assertEquals(935, $result['income_tax']);
        $this->assertEquals(420, $result['employee_pension']); // 7% of 6000 = 420
        $this->assertEquals(4645, $result['net_salary']);
    }

    /**
     * Test Tier 6: 7,801 - 10,900 ETB (30% tax rate, deduction 955 ETB).
     * Taxable: 10,000 ETB -> Tax: (10000 * 0.30) - 955 = 2045 ETB.
     */
    public function test_tax_bracket_tier_6_30_percent()
    {
        $result = $this->calculator->calculate(basicSalary: 10000);

        $this->assertEquals(2045, $result['income_tax']);
        $this->assertEquals(700, $result['employee_pension']); // 7% of 10000 = 700
        $this->assertEquals(7255, $result['net_salary']);
    }

    /**
     * Test Tier 7: Over 10,900 ETB (35% tax rate, deduction 1,500 ETB).
     * Taxable: 20,000 ETB -> Tax: (20000 * 0.35) - 1500 = 5500 ETB.
     */
    public function test_tax_bracket_tier_7_35_percent()
    {
        $result = $this->calculator->calculate(basicSalary: 20000);

        $this->assertEquals(5500, $result['income_tax']);
        $this->assertEquals(1400, $result['employee_pension']); // 7% of 20000 = 1400
        $this->assertEquals(2200, $result['employer_pension']); // 11% of 20000 = 2200
        $this->assertEquals(13100, $result['net_salary']);
    }

    /**
     * Test with full components: Allowances, Overtime, Bonus, and Deductions.
     */
    public function test_calculation_with_all_components_and_deductions()
    {
        $result = $this->calculator->calculate(
            basicSalary: 15000,
            transportAllowance: 2000,
            housingAllowance: 3000,
            positionAllowance: 1000,
            overtimePay: 1500,
            bonus: 2500,
            advanceDeduction: 1000,
            unpaidLeaveDeduction: 500,
        );

        // Gross = 15000 + 2000 + 3000 + 1000 + 1500 + 2500 = 25000
        $this->assertEquals(25000, $result['gross_salary']);
        $this->assertEquals(25000, $result['taxable_income']);

        // Tax on 25000 (Tier 7, 35% - 1500) = (25000 * 0.35) - 1500 = 7250
        $this->assertEquals(7250, $result['income_tax']);

        // Employee Pension = 7% of Basic Salary (15000) = 1050
        $this->assertEquals(1050, $result['employee_pension']);

        // Employer Pension = 11% of Basic Salary (15000) = 1650
        $this->assertEquals(1650, $result['employer_pension']);

        // Deductions = 1000 + 500 = 1500
        $this->assertEquals(1500, $result['total_deductions']);

        // Net = Gross (25000) - Tax (7250) - Employee Pension (1050) - Deductions (1500) = 15200
        $this->assertEquals(15200, $result['net_salary']);
    }
}
