<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->text('bank_account_number')->nullable()->change();
        });

        Schema::table('employees', function (Blueprint $table) {
            $table->text('bank_account_number')->change();
        });

        Schema::table('transaction_logs', function (Blueprint $table) {
            $table->text('from_account')->change();
            $table->text('to_account')->change();
        });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->string('bank_account_number')->nullable()->change();
        });

        Schema::table('employees', function (Blueprint $table) {
            $table->string('bank_account_number')->change();
        });

        Schema::table('transaction_logs', function (Blueprint $table) {
            $table->string('from_account')->change();
            $table->string('to_account')->change();
        });
    }
};
