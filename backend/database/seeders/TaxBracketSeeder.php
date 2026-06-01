<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class TaxBracketSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
   public function run(): void
{
    $brackets = [
        ['min_income' => 0,      'max_income' => 600,   'tax_rate' => 0,  'deduction' => 0],
        ['min_income' => 601,    'max_income' => 1650,  'tax_rate' => 10, 'deduction' => 60],
        ['min_income' => 1651,   'max_income' => 3200,  'tax_rate' => 15, 'deduction' => 142.50],
        ['min_income' => 3201,   'max_income' => 5250,  'tax_rate' => 20, 'deduction' => 302.50],
        ['min_income' => 5251,   'max_income' => 7800,  'tax_rate' => 25, 'deduction' => 565],
        ['min_income' => 7801,   'max_income' => 10900, 'tax_rate' => 30, 'deduction' => 955],
        ['min_income' => 10901,  'max_income' => null,  'tax_rate' => 35, 'deduction' => 1500],
    ];

    foreach ($brackets as $bracket) {
        // firstOrCreate prevents duplicates when db:seed is run more than once
        \App\Models\TaxBracket::firstOrCreate(
            ['min_income' => $bracket['min_income']], // match key
            $bracket                                   // values to set if creating
        );
    }

    $this->command->info('  ✅ Ethiopian PAYE tax brackets seeded (' . count($brackets) . ' brackets).');
}
}
