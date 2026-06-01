<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Employee extends Model
{
    protected $fillable = [
        'company_id',
        'full_name',
        'email',
        'phone',
        'position',
        'department',
        'bank_name',
        'bank_account_number',
        'basic_salary',
        'transport_allowance',
        'housing_allowance',
        'position_allowance',
        'status',
    ];

    protected $casts = [
        'bank_account_number' => 'encrypted',
    ];

    public function company()
    {
        return $this->belongsTo(Company::class);
    }

    public function salaryRecords()
    {
        return $this->hasMany(SalaryRecord::class);
    }

    public function grossSalary(): float
    {
        return $this->basic_salary
            + $this->transport_allowance
            + $this->housing_allowance
            + $this->position_allowance;
    }
}