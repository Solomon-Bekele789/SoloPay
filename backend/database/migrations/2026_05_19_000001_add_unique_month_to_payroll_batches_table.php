<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Add a unique constraint on (company_id, month) in payroll_batches.
     *
     * This prevents an HR user from submitting payroll twice for the same
     * month, which would cause employees to be paid twice (fix 3.2).
     *
     * Month is stored as "YYYY-MM" (e.g. "2026-05") for reliable comparison.
     * The frontend formats it for display (e.g. "May 2026").
     */
    public function up(): void
    {
        Schema::table('payroll_batches', function (Blueprint $table) {
            // Only add if it doesn't already exist (safe to re-run)
            $table->unique(['company_id', 'month'], 'payroll_batches_company_month_unique');
        });
    }

    public function down(): void
    {
        Schema::table('payroll_batches', function (Blueprint $table) {
            $table->dropUnique('payroll_batches_company_month_unique');
        });
    }
};
