# Operational Notes — SoloPay

## Audit logging
A simple `audit_logs` table is included to capture sensitive actions. Use `App\Services\AuditLogger::log(...)` from controllers or jobs when an important action occurs.

Example usage in a controller:

```php
use App\Services\AuditLogger;

// after updating employee
AuditLogger::log(auth()->id(), 'update_employee', 'Employee', $employee->id, $old, $employee->toArray());
```

This provides a minimal audit trail until you integrate a fuller solution like `spatie/laravel-activitylog`.

## Encrypting bank account numbers
`bank_account_number` on `Company` and `Employee` models is now cast as `encrypted`. Laravel will handle encryption at rest. To use this cast, ensure `APP_KEY` is set in production.

Accessing the value:
```php
$acc = $employee->bank_account_number; // decrypted automatically
$employee->bank_account_number = '1234567890';
$employee->save(); // stored encrypted
```

## Payroll business logic configuration
Payroll rates and taxable allowance rules are now configurable in `config/payroll.php`.

- `PAYROLL_EMPLOYEE_PENSION_RATE` sets the employee pension percentage.
- `PAYROLL_EMPLOYER_PENSION_RATE` sets the employer pension percentage.
- `PAYROLL_TAXABLE_COMPONENTS` controls which salary components are included in taxable income.

Example values in `.env.example`:

```
PAYROLL_EMPLOYEE_PENSION_RATE=7
PAYROLL_EMPLOYER_PENSION_RATE=11
PAYROLL_TAXABLE_COMPONENTS=basic_salary,transport_allowance,housing_allowance,position_allowance,overtime_pay,bonus
```

This means transport and housing allowances can be excluded from taxable salary without code changes simply by adjusting the env value.

## Pagination guidance
Replace `->get()` with `->paginate(50)` on list endpoints. Example:

```php
return Employee::where('company_id', auth()->user()->company_id)->paginate(50);
```

On the frontend, handle `res.data.data` and `res.data.meta`/`links` for pagination.

## Queue workers
See `docs/DEPLOYMENT.md` for Supervisor example to run `php artisan queue:work`.

