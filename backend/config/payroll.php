<?php

return [
    'employee_pension_rate' => env('PAYROLL_EMPLOYEE_PENSION_RATE', 7),
    'employer_pension_rate' => env('PAYROLL_EMPLOYER_PENSION_RATE', 11),

    // Which salary components should be included in taxable income.
    // Example: if transport allowance is tax-exempt, remove it from this list.
    'taxable_components' => array_filter(array_map('trim', explode(',', env('PAYROLL_TAXABLE_COMPONENTS', 'basic_salary,transport_allowance,housing_allowance,position_allowance,overtime_pay,bonus')))),

    'default_currency' => env('PAYROLL_DEFAULT_CURRENCY', 'ETB'),
];
