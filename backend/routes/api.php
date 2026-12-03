<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\CompanyController;
use App\Http\Controllers\EmployeeController;
use App\Http\Controllers\PayrollController;
use App\Http\Controllers\BankController;
use App\Http\Controllers\ReportController;
use Illuminate\Support\Facades\Route;

// ─────────────────────────────────────────────────────────────
// PUBLIC ROUTES — no authentication required
// Rate limited to prevent brute-force and spam (fix 2.6)
// ─────────────────────────────────────────────────────────────
Route::middleware('throttle:register')->post('/register',       [AuthController::class, 'register']);
Route::middleware('throttle:login')->post('/login',             [AuthController::class, 'login']);
Route::middleware('throttle:login')->post('/forgot-password',   [AuthController::class, 'forgotPassword']);
Route::middleware('throttle:login')->post('/reset-password',    [AuthController::class, 'resetPassword']);

// ─────────────────────────────────────────────────────────────
// AUTHENTICATED ROUTES — all roles (hr, bank_officer, employee)
// ─────────────────────────────────────────────────────────────
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/logout',          [AuthController::class, 'logout']);
    Route::get('/me',               [AuthController::class, 'me']);
    Route::post('/change-password', [AuthController::class, 'changePassword']);

    // ─────────────────────────────────────────────────────────
    // HR ONLY — company & employee management, payroll submission
    // ─────────────────────────────────────────────────────────
    Route::middleware('role:hr')->group(function () {

        // Company — HR can view and update their own company only
        // (CompanyController enforces ownership — see fix 2.5)
        Route::get('/companies',          [CompanyController::class, 'index']);
        Route::get('/companies/{company}', [CompanyController::class, 'show']);
        Route::put('/companies/{company}', [CompanyController::class, 'update']);
        Route::patch('/companies/{company}', [CompanyController::class, 'update']);

        // Employees — full CRUD for HR & bulk import
        Route::get('/employees',              [EmployeeController::class, 'index']);
        Route::get('/employees/template',     [EmployeeController::class, 'exportTemplate']);
        Route::middleware('active_company')->group(function () {
            Route::post('/employees/import',                  [EmployeeController::class, 'import']);
            Route::post('/employees',                         [EmployeeController::class, 'store']);
            Route::put('/employees/{employee}',               [EmployeeController::class, 'update']);
            Route::patch('/employees/{employee}',             [EmployeeController::class, 'update']);
            Route::delete('/employees/{employee}',            [EmployeeController::class, 'destroy']);
            Route::post('/employees/{employee}/reactivate',   [EmployeeController::class, 'reactivate']);
            Route::post('/employees/{employee}/toggle-login', [EmployeeController::class, 'toggleLogin']);

            // Payroll writes — blocked when company is suspended
            Route::post('/payroll/draft',                     [PayrollController::class, 'saveDraft']);
            Route::put('/payroll/{payrollBatch}',             [PayrollController::class, 'updateDraft']);
            Route::delete('/payroll/{payrollBatch}',          [PayrollController::class, 'deleteDraft']);
            Route::post('/payroll/submit',                    [PayrollController::class, 'submit']);
            Route::post('/payroll/{payrollBatch}/resubmit',   [PayrollController::class, 'resubmit']);
        });
        Route::get('/employees/{employee}',   [EmployeeController::class, 'show']);

        // Payroll reads — remain accessible even if suspended
        Route::post('/payroll/preview',                    [PayrollController::class, 'preview']);
        Route::get('/payroll',                             [PayrollController::class, 'index']);
        Route::get('/payroll/{payrollBatch}',              [PayrollController::class, 'show']);

        // Reports & Compliance Exports (Phase 2)
        Route::get('/payroll/{payrollBatch}/export/register',          [ReportController::class, 'exportPayrollRegister']);
        Route::get('/payroll/{payrollBatch}/export/era-tax',           [ReportController::class, 'exportEraTaxDeclaration']);
        Route::get('/payroll/{payrollBatch}/export/pension',           [ReportController::class, 'exportPensionSchedule']);
        Route::get('/payroll/{payrollBatch}/export/bank-disbursement', [ReportController::class, 'exportBankDisbursement']);
    });

    // ─────────────────────────────────────────────────────────
    // BANK OFFICER ONLY — review and process submitted payrolls
    // ─────────────────────────────────────────────────────────
    Route::middleware('role:bank_officer')->group(function () {

        Route::get('/bank/pending',                 [BankController::class, 'pendingPayrolls']);
        Route::get('/bank/history',                 [BankController::class, 'payrollHistory']);
        Route::post('/bank/approve/{payrollBatch}', [BankController::class, 'approvePayroll']);
        Route::post('/bank/reject/{payrollBatch}',  [BankController::class, 'rejectPayroll']);
        Route::post('/bank/retry/{payrollBatch}',   [BankController::class, 'retryFailedRecords']);

        // Bank Bulk Disbursement & Payroll Exports (Phase 2)
        Route::get('/bank/{payrollBatch}/export/disbursement',         [ReportController::class, 'exportBankDisbursement']);
        Route::get('/bank/{payrollBatch}/export/register',             [ReportController::class, 'exportPayrollRegister']);
    });

    // ─────────────────────────────────────────────────────────
    // ADMIN ONLY — manage bank officers, companies & system logs
    // ─────────────────────────────────────────────────────────
    Route::middleware('role:admin')->group(function () {

        Route::get('/admin/bank-officers',           [AdminController::class, 'listBankOfficers']);
        Route::post('/admin/bank-officers',          [AdminController::class, 'createBankOfficer']);
        Route::delete('/admin/bank-officers/{user}', [AdminController::class, 'deleteBankOfficer']);

        Route::get('/admin/companies',                        [AdminController::class, 'listCompanies']);
        Route::post('/admin/companies/{company}/toggle-status', [AdminController::class, 'toggleCompanyStatus']);

        Route::get('/admin/audit-logs',                  [AdminController::class, 'listAuditLogs']);
        Route::get('/admin/sms-logs',                    [AdminController::class, 'listSmsLogs']);
        Route::post('/admin/sms-logs/{smsLog}/retry',    [AdminController::class, 'retrySmsLog']);
        Route::get('/admin/transaction-logs',            [AdminController::class, 'listTransactionLogs']);
    });

    // ─────────────────────────────────────────────────────────
    // EMPLOYEE ONLY — view own payslips
    // ─────────────────────────────────────────────────────────
    Route::middleware('role:employee')->group(function () {

        // Returns only the authenticated employee's own record (fix 2.3)
        Route::get('/employee/me',  [EmployeeController::class, 'myProfile']);
    });
});
