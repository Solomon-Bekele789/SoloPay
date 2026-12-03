<?php

namespace App\Http\Controllers;

use App\Jobs\SendSalaryDisbursementSms;
use App\Mail\BankOfficerWelcomeMail;
use App\Models\AuditLog;
use App\Models\Company;
use App\Models\SmsLog;
use App\Models\TransactionLog;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class AdminController extends Controller
{
    /**
     * List all bank officer accounts.
     * Only accessible by admin role (fix 3.1).
     */
    public function listBankOfficers()
    {
        $officers = User::where('role', 'bank_officer')
            ->select('id', 'name', 'email', 'created_at')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($officers);
    }

    /**
     * Create a new bank officer account.
     * Only accessible by admin role (fix 3.1).
     */
    public function createBankOfficer(Request $request)
    {
        $validated = $request->validate([
            'name'  => 'required|string|max:255',
            'email' => 'required|email|unique:users,email|max:255',
        ]);

        $plainPassword = Str::password(14);
        $loginUrl      = rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/') . '/login';

        $officer = User::create([
            'name'                 => $validated['name'],
            'email'                => $validated['email'],
            'password'             => Hash::make($plainPassword),
            'role'                 => 'bank_officer',
            'company_id'           => null,
            'must_change_password' => true,
        ]);

        // Send welcome email with temp credentials
        try {
            Mail::to($validated['email'])->send(new BankOfficerWelcomeMail(
                officerName:  $validated['name'],
                email:        $validated['email'],
                tempPassword: $plainPassword,
                loginUrl:     $loginUrl,
            ));
            Log::info('Bank officer welcome email sent', ['email' => $validated['email']]);
        } catch (\Exception $e) {
            // Email failed — log as fallback
            Log::error('Failed to send bank officer welcome email', [
                'email'         => $validated['email'],
                'error'         => $e->getMessage(),
                'temp_password' => $plainPassword,
            ]);
        }

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'create_bank_officer',
            model: User::class,
            modelId: $officer->id,
            old: null,
            new: ['name' => $officer->name, 'email' => $officer->email, 'role' => 'bank_officer']
        );

        return response()->json([
            'message' => 'Bank officer account created. Credentials logged — wire up email to deliver securely.',
            'officer' => [
                'id'    => $officer->id,
                'name'  => $officer->name,
                'email' => $officer->email,
            ],
        ], 201);
    }

    /**
     * Delete (deactivate) a bank officer account.
     * Prevents deleting the last officer to avoid locking out all approvals.
     */
    public function deleteBankOfficer(Request $request, User $user)
    {
        // Only bank officers can be deleted via this endpoint
        if ($user->role !== 'bank_officer') {
            return response()->json([
                'message' => 'This endpoint only manages bank officer accounts.',
            ], 422);
        }

        // Prevent deleting yourself
        if ($user->id === $request->user()->id) {
            return response()->json([
                'message' => 'You cannot delete your own account.',
            ], 422);
        }

        // Prevent removing the last bank officer
        $officerCount = User::where('role', 'bank_officer')->count();
        if ($officerCount <= 1) {
            return response()->json([
                'message' => 'Cannot delete the last bank officer — at least one must remain to approve payrolls.',
            ], 422);
        }

        $officerInfo = ['name' => $user->name, 'email' => $user->email, 'role' => 'bank_officer'];
        $user->delete();

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'delete_bank_officer',
            model: User::class,
            modelId: $user->id,
            old: $officerInfo,
            new: null
        );

        return response()->json([
            'message' => "Bank officer {$user->name} ({$user->email}) has been removed.",
        ]);
    }

    /**
     * List all registered companies with employee and payroll batch counts.
     */
    public function listCompanies(Request $request)
    {
        $perPage = min(max((int) $request->input('per_page', 15), 1), 100);

        $query = Company::withCount(['employees', 'payrollBatches'])
            ->orderBy('created_at', 'desc');

        if (in_array($request->input('status'), ['active', 'suspended'], true)) {
            $query->where('status', $request->input('status'));
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('tin_number', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        return response()->json($query->paginate($perPage));
    }

    /**
     * Toggle a company's status between active and suspended.
     */
    public function toggleCompanyStatus(Request $request, Company $company)
    {
        $oldStatus = $company->status ?: 'active';
        $newStatus = $oldStatus === 'active' ? 'suspended' : 'active';

        $company->update(['status' => $newStatus]);

        AuditLogger::log(
            userId: $request->user()->id,
            action: $newStatus === 'suspended' ? 'admin_suspend_company' : 'admin_activate_company',
            model: Company::class,
            modelId: $company->id,
            old: ['status' => $oldStatus],
            new: ['status' => $newStatus]
        );

        return response()->json([
            'message' => "Company {$company->name} is now {$newStatus}.",
            'company' => $company->fresh(),
        ]);
    }

    /**
     * List audit trail entries (paginated & filterable).
     */
    public function listAuditLogs(Request $request)
    {
        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);

        $query = AuditLog::with('user:id,name,email,role')
            ->orderBy('created_at', 'desc');

        if ($action = trim((string) $request->input('action', ''))) {
            $query->where('action', 'like', "%{$action}%");
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('action', 'like', "%{$search}%")
                  ->orWhere('model', 'like', "%{$search}%")
                  ->orWhere('ip_address', 'like', "%{$search}%")
                  ->orWhereHas('user', fn ($uq) => $uq->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%"));
            });
        }

        return response()->json($query->paginate($perPage));
    }

    /**
     * List SMS notification logs (paginated & filterable).
     */
    public function listSmsLogs(Request $request)
    {
        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);

        $query = SmsLog::orderBy('created_at', 'desc');

        if (in_array($request->input('status'), ['pending', 'sent', 'failed'], true)) {
            $query->where('status', $request->input('status'));
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('phone', 'like', "%{$search}%")
                  ->orWhere('message', 'like', "%{$search}%")
                  ->orWhere('provider', 'like', "%{$search}%");
            });
        }

        return response()->json($query->paginate($perPage));
    }

    /**
     * Re-queue a failed or pending SMS notification.
     */
    public function retrySmsLog(Request $request, SmsLog $smsLog)
    {
        if ($smsLog->status === 'sent') {
            return response()->json([
                'message' => 'This SMS has already been sent.',
            ], 422);
        }

        $oldStatus = $smsLog->status;
        $smsLog->update([
            'status'  => 'pending',
            'sent_at' => null,
        ]);

        SendSalaryDisbursementSms::dispatch($smsLog->id);

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'retry_sms_log',
            model: SmsLog::class,
            modelId: $smsLog->id,
            old: ['status' => $oldStatus],
            new: ['status' => 'pending']
        );

        return response()->json([
            'message' => 'SMS notification has been queued for retry.',
            'sms_log' => $smsLog->fresh(),
        ]);
    }

    /**
     * List bank transaction logs with masked account numbers.
     */
    public function listTransactionLogs(Request $request)
    {
        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);

        $query = TransactionLog::with([
            'salaryRecord.employee:id,full_name',
            'salaryRecord.payrollBatch:id,month,company_id',
            'salaryRecord.payrollBatch.company:id,name',
        ])->orderBy('created_at', 'desc');

        if (in_array($request->input('status'), ['simulated', 'pending', 'success', 'failed'], true)) {
            $query->where('status', $request->input('status'));
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where('reference', 'like', "%{$search}%");
        }

        $paginated = $query->paginate($perPage);

        $paginated->getCollection()->transform(function ($log) {
            $log->from_account_masked = $this->maskAccount($log->from_account);
            $log->to_account_masked   = $this->maskAccount($log->to_account);
            $log->makeHidden(['from_account', 'to_account']);
            return $log;
        });

        return response()->json($paginated);
    }

    private function maskAccount(?string $account): string
    {
        if (empty($account)) {
            return 'N/A';
        }
        $len = strlen($account);
        if ($len <= 4) {
            return str_repeat('*', $len);
        }
        return str_repeat('*', $len - 4) . substr($account, -4);
    }
}
