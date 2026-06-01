<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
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

        // Generate a secure random password — delivered out-of-band
        // TODO: send via email once mail is configured (fix 3.6)
        $plainPassword = Str::password(14);

        $officer = User::create([
            'name'       => $validated['name'],
            'email'      => $validated['email'],
            'password'   => Hash::make($plainPassword),
            'role'       => 'bank_officer',
            'company_id' => null,
        ]);

        // Log temp password until email delivery is wired up
        \Illuminate\Support\Facades\Log::info('Bank officer account created', [
            'officer_id'    => $officer->id,
            'email'         => $officer->email,
            // Remove this line once email notifications are wired up (fix 3.6)
            'temp_password' => $plainPassword,
        ]);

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

        $user->delete();

        return response()->json([
            'message' => "Bank officer {$user->name} ({$user->email}) has been removed.",
        ]);
    }
}
