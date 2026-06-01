<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class BankOfficerSeeder extends Seeder
{
    /**
     * Create the default bank officer account and one admin account.
     *
     * Uses firstOrCreate so running db:seed multiple times is safe — no duplicates.
     *
     * IMPORTANT: Change these credentials immediately after first deployment.
     * The passwords here are only for initial setup — treat them like root passwords.
     */
    public function run(): void
    {
        // ── Default Admin account ────────────────────────────────────
        // Admin can create / manage bank officer accounts via /admin/* routes
        User::firstOrCreate(
            ['email' => 'admin@solopay.et'],
            [
                'name'       => 'SoloPay Admin',
                'password'   => Hash::make('Admin@SoloPay2026!'),
                'role'       => 'admin',
                'company_id' => null,
            ]
        );

        // ── Default Bank Officer account ─────────────────────────────
        // Used by the bank officer to review, approve, and reject payrolls
        User::firstOrCreate(
            ['email' => 'officer@cbe.et'],
            [
                'name'       => 'CBE Bank Officer',
                'password'   => Hash::make('Bank@SoloPay2026!'),
                'role'       => 'bank_officer',
                'company_id' => null,
            ]
        );

        $this->command->info('  ✅ Bank officer and admin accounts seeded.');
        $this->command->warn('  ⚠️  Change default passwords immediately after first login!');
        $this->command->line('     Admin:        admin@solopay.et  /  Admin@SoloPay2026!');
        $this->command->line('     Bank Officer: officer@cbe.et    /  Bank@SoloPay2026!');
    }
}
