<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TransactionLog extends Model
{
    protected $fillable = [
        'salary_record_id',
        'reference',
        'amount',
        'from_account',
        'to_account',
        'status',
        'bank_response',
        'processed_at',
    ];

    protected $casts = [
        'from_account'  => 'encrypted',
        'to_account'    => 'encrypted',
        'bank_response' => 'array',
        'processed_at'  => 'datetime',
    ];

    public function salaryRecord()
    {
        return $this->belongsTo(SalaryRecord::class);
    }
}
