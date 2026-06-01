<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call([
            TaxBracketSeeder::class,   // Ethiopian PAYE tax brackets (required first)
            BankOfficerSeeder::class,  // Admin + bank officer accounts
            TestDataSeeder::class,     // Companies, HR, employees, payroll batches
        ]);
    }
}
