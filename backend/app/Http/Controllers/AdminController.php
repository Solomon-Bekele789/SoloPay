<?php

namespace App\Http\Controllers;

use App\Mail\BankOfficerWelcomeMail;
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
}
