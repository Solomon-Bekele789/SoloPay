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
    // Ethiopian PAYE tax brackets (Proclamation 979/2016)
    Schema::create('tax_brackets', function (Blueprint $table) {
        $table->id();
        $table->decimal('min_income', 15, 2);
        $table->decimal('max_income', 15, 2)->nullable(); // null = no upper limit
        $table->decimal('tax_rate', 5, 2); // percentage e.g. 10.00
        $table->decimal('deduction', 15, 2)->default(0);
        $table->timestamps();
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tax_calculations');
    }
};
