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
    ): array {
        $grossSalary = $basicSalary
            + $transportAllowance
            + $housingAllowance
            + $positionAllowance;

        $incomeTax       = $this->calculateTax($grossSalary);
        $employeePension = round($basicSalary * 0.07, 2); // 7%
        $employerPension = round($basicSalary * 0.11, 2); // 11%
        $netSalary       = $grossSalary - $incomeTax - $employeePension;

        return [
            'gross_salary'     => round($grossSalary, 2),
            'income_tax'       => round($incomeTax, 2),
            'employee_pension' => $employeePension,
            'employer_pension' => $employerPension,
            'net_salary'       => round($netSalary, 2),
        ];
    }

    private function calculateTax(float $grossSalary): float
    {
        $bracket = TaxBracket::where('min_income', '<=', $grossSalary)
            ->where(function ($query) use ($grossSalary) {
                $query->whereNull('max_income')
                      ->orWhere('max_income', '>=', $grossSalary);
            })
            ->first();

        if (!$bracket || $bracket->tax_rate == 0) {
            return 0;
        }

        return ($grossSalary * ($bracket->tax_rate / 100)) - $bracket->deduction;
    }
}