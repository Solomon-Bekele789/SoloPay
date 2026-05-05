<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
   public function up(): void
{
    Schema::create('salary_records', function (Blueprint $table) {
        $table->id();
        $table->foreignId('payroll_batch_id')->constrained()->cascadeOnDelete();
        $table->foreignId('employee_id')->constrained()->cascadeOnDelete();
        $table->decimal('basic_salary', 15, 2);
        $table->decimal('transport_allowance', 15, 2)->default(0);
        $table->decimal('housing_allowance', 15, 2)->default(0);
        $table->decimal('position_allowance', 15, 2)->default(0);
        $table->decimal('gross_salary', 15, 2);
        $table->decimal('income_tax', 15, 2);
        $table->decimal('employee_pension', 15, 2); // 7% employee
        $table->decimal('employer_pension', 15, 2); // 11% employer
        $table->decimal('net_salary', 15, 2);
        $table->enum('payment_status', [
            'pending',
            'paid',
            'failed'
        ])->default('pending');
        $table->string('transaction_reference')->nullable();
        $table->timestamps();
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('salary_records');
    }
};
