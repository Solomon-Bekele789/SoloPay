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
    Schema::create('employees', function (Blueprint $table) {
        $table->id();
        $table->foreignId('company_id')->constrained()->cascadeOnDelete();
        $table->string('full_name');
        $table->string('email')->unique();
        $table->string('phone');
        $table->string('position');
        $table->string('department');
        $table->string('bank_name');
        $table->string('bank_account_number');
        $table->decimal('basic_salary', 15, 2);
        $table->decimal('transport_allowance', 15, 2)->default(0);
        $table->decimal('housing_allowance', 15, 2)->default(0);
        $table->decimal('position_allowance', 15, 2)->default(0);
        $table->enum('status', ['active', 'inactive'])->default('active');
        $table->timestamps();
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('employees');
    }
};
