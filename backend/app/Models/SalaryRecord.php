<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SalaryRecord extends Model
{
    protected $fillable = [
        'payroll_batch_id',
        'employee_id',
        'basic_salary',
        'transport_allowance',
        'housing_allowance',
        'position_allowance',
        'gross_salary',
        'income_tax',
        'employee_pension',
        'employer_pension',
        'net_salary',
        'payment_status',
        'transaction_reference',
    ];

    public function employee()
    {
        return $this->belongsTo(Employee::class);
    }

    public function payrollBatch()
    {
        return $this->belongsTo(PayrollBatch::class);
    }

    public function transactionLog()
    {
        return $this->hasOne(TransactionLog::class);
    }
}