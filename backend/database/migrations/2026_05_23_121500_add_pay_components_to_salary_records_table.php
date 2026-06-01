<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('salary_records', function (Blueprint $table) {
            $table->decimal('overtime_pay', 15, 2)->default(0)->after('position_allowance');
            $table->decimal('bonus', 15, 2)->default(0)->after('overtime_pay');
            $table->decimal('advance_deduction', 15, 2)->default(0)->after('bonus');
            $table->decimal('unpaid_leave_deduction', 15, 2)->default(0)->after('advance_deduction');
            $table->decimal('taxable_income', 15, 2)->default(0)->after('gross_salary');
            $table->decimal('total_deductions', 15, 2)->default(0)->after('unpaid_leave_deduction');
        });
    }

    public function down(): void
    {
        Schema::table('salary_records', function (Blueprint $table) {
            $table->dropColumn([
                'overtime_pay',
                'bonus',
                'advance_deduction',
                'unpaid_leave_deduction',
                'taxable_income',
                'total_deductions',
            ]);
        });
    }
};
