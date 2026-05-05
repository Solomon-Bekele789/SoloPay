<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Company extends Model
{
    protected $fillable = [
        'name',
        'email',
        'phone',
        'address',
        'tin_number',
        'bank_name',
        'bank_account_number',
        'status',
    ];

    public function employees()
    {
        return $this->hasMany(Employee::class);
    }

    public function payrollBatches()
    {
        return $this->hasMany(PayrollBatch::class);
    }
}