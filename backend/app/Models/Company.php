<?php
// app/Models/Company.php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Company extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'tin_number',
        'industry',
        'city',
        'address',
        'phone',
        'email',
        'bank_name',
        'bank_account_number',
        'logo_url',
        'status',
    ];

    protected $casts = [
        'bank_account_number' => 'encrypted',
    ];

    public function users()
    {
        return $this->hasMany(User::class);
    }

    public function employees()
    {
        return $this->hasMany(Employee::class);
    }

    public function payrollBatches()
    {
        return $this->hasMany(PayrollBatch::class);
    }
}