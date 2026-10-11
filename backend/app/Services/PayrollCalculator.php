<?php

namespace App\Services;

use App\Models\TaxBracket;

class PayrollCalculator
{
    public function calculate(
        float $basicSalary,
        float $transportAllowance = 0,
        float $housingAllowance = 0,
        float $positionAllowance = 0,
        float $overtimePay = 0,
        float $bonus = 0,
        float $advanceDeduction = 0,
        float $unpaidLeaveDeduction = 0,
    ): array {
        $components = [
            'basic_salary'        => $basicSalary,
            'transport_allowance' => $transportAllowance,
            'housing_allowance'   => $housingAllowance,
            'position_allowance'  => $positionAllowance,
            'overtime_pay'        => $overtimePay,
            'bonus'               => $bonus,
        ];

        $grossSalary   = array_sum($components);
        $deductions    = $advanceDeduction + $unpaidLeaveDeduction;
        $taxableIncome = $this->calculateTaxableIncome($components);
        $incomeTax     = $this->calculateTax($taxableIncome);
        $employeePension = round($basicSalary * (config('payroll.employee_pension_rate', 7) / 100), 2);
        $employerPension = round($basicSalary * (config('payroll.employer_pension_rate', 11) / 100), 2);
        $netSalary     = $grossSalary - $incomeTax - $employeePension - $deductions;

        return [
            'gross_salary'           => round($grossSalary, 2),
            'taxable_income'         => round($taxableIncome, 2),
            'income_tax'             => round($incomeTax, 2),
            'employee_pension'       => $employeePension,
            'employer_pension'       => $employerPension,
            'overtime_pay'           => round($overtimePay, 2),
            'bonus'                  => round($bonus, 2),
            'advance_deduction'      => round($advanceDeduction, 2),
            'unpaid_leave_deduction' => round($unpaidLeaveDeduction, 2),
            'total_deductions'       => round($deductions, 2),
            'net_salary'             => round($netSalary, 2),
        ];
    }

    private function calculateTaxableIncome(array $components): float
    {
        $taxableComponents = config('payroll.taxable_components', [
            'basic_salary',
            'transport_allowance',
            'housing_allowance',
            'position_allowance',
            'overtime_pay',
            'bonus',
        ]);

        $taxableIncome = 0;

        foreach ($taxableComponents as $component) {
            if (isset($components[$component])) {
                $taxableIncome += $components[$component];
            }
        }

        return max(0, $taxableIncome);
    }

    private function calculateTax(float $taxableIncome): float
    {
        try {
            $bracket = TaxBracket::where('min_income', '<=', $taxableIncome)
                ->where(function ($query) use ($taxableIncome) {
                    $query->whereNull('max_income')
                          ->orWhere('max_income', '>=', $taxableIncome);
                })
                ->first();

            if ($bracket) {
                if ($bracket->tax_rate == 0) {
                    return 0;
                }
                return ($taxableIncome * ($bracket->tax_rate / 100)) - $bracket->deduction;
            }
        } catch (\Throwable $e) {
            // If database is unreachable or table unseeded, fall back to statutory Ethiopian brackets
        }

        return $this->statutoryTaxCalculation($taxableIncome);
    }

    /**
     * Statutory Ethiopian PAYE Progressive Tax Brackets (Proclamation 979/2016).
     */
    public function statutoryTaxCalculation(float $taxableIncome): float
    {
        if ($taxableIncome <= 600) {
            return 0;
        } elseif ($taxableIncome <= 1650) {
            return ($taxableIncome * 0.10) - 60;
        } elseif ($taxableIncome <= 3200) {
            return ($taxableIncome * 0.15) - 142.50;
        } elseif ($taxableIncome <= 5250) {
            return ($taxableIncome * 0.20) - 302.50;
        } elseif ($taxableIncome <= 7800) {
            return ($taxableIncome * 0.25) - 565;
        } elseif ($taxableIncome <= 10900) {
            return ($taxableIncome * 0.30) - 955;
        } else {
            return ($taxableIncome * 0.35) - 1500;
        }
    }
}