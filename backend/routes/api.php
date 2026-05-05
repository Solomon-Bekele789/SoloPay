<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\CompanyController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\PayrollController;
use App\Http\Controllers\BankController;
use Illuminate\Support\Facades\Route;

// Public routes
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login',    [AuthController::class, 'login']);

// Protected routes
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me',      [AuthController::class, 'me']);

    // Company routes
    Route::apiResource('companies', CompanyController::class);

    // Employee routes
    Route::apiResource('employees', EmployeeController::class);

    // Payroll routes
    Route::post('/payroll/preview', [PayrollController::class, 'preview']);
    Route::post('/payroll/submit',  [PayrollController::class, 'submit']);
    Route::get('/payroll',          [PayrollController::class, 'index']);
    Route::get('/payroll/{payrollBatch}', [PayrollController::class, 'show']);

    // Bank routes
    Route::get('/bank/pending',                          [BankController::class, 'pendingPayrolls']);
    Route::post('/bank/approve/{payrollBatch}',          [BankController::class, 'approvePayroll']);
    Route::post('/bank/reject/{payrollBatch}',           [BankController::class, 'rejectPayroll']);
});