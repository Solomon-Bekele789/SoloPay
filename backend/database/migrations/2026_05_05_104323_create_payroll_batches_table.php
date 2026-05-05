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
    Schema::create('payroll_batches', function (Blueprint $table) {
        $table->id();
        $table->foreignId('company_id')->constrained()->cascadeOnDelete();
        $table->string('month'); // e.g. "January 2025"
        $table->decimal('total_gross', 15, 2);
        $table->decimal('total_tax', 15, 2);
        $table->decimal('total_pension', 15, 2);
        $table->decimal('total_net', 15, 2);
        $table->enum('status', [
            'draft',
            'submitted',
            'bank_approved',
            'bank_rejected',
            'processed'
        ])->default('draft');
        $table->foreignId('submitted_by')->nullable()->constrained('users');
        $table->timestamp('submitted_at')->nullable();
        $table->timestamp('processed_at')->nullable();
        $table->string('bank_reference')->nullable(); // filled when bank processes
        $table->text('rejection_reason')->nullable();
        $table->timestamps();
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('payroll_batches');
    }
};
