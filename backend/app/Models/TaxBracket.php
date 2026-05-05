<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TaxBracket extends Model
{
    protected $fillable = [
        'min_income',
        'max_income',
        'tax_rate',
        'deduction',
    ];
}