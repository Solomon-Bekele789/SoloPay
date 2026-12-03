<?php
// app/Http/Controllers/AuthController.php

namespace App\Http\Controllers;

use App\Models\Company;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Register a new company + HR admin account in one step.
     */
    public function register(Request $request)
    {
        $request->validate([
            // Company fields
            'company_name'  => 'required|string|max:255',
            'tin_number'    => 'required|string|unique:companies,tin_number',
            'industry'      => 'required|string|max:100',
            'city'          => 'required|string|max:100',
            'address'       => 'required|string|max:255',
            'phone'         => 'required|string|max:20',
            'company_email' => 'required|email|unique:companies,email',

            // HR admin account fields
            'hr_name'       => 'required|string|max:255',
            'hr_email'      => 'required|email|unique:users,email',
            'password'      => 'required|string|min:8|confirmed',
        ]);

        // 1. Create the company
        $company = Company::create([
            'name'       => $request->company_name,
            'tin_number' => $request->tin_number,
            'industry'   => $request->industry,
            'city'       => $request->city,
            'address'    => $request->address,
            'phone'      => $request->phone,
            'email'      => $request->company_email,
        ]);

        // 2. Create the HR admin user linked to that company
        $user = User::create([
            'name'       => $request->hr_name,
            'email'      => $request->hr_email,
            'password'   => Hash::make($request->password),
            'company_id' => $company->id,
            'role'       => 'hr',
        ]);

        // 3. Generate Sanctum token
        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Company registered successfully!',
            'token'   => $token,
            'user'    => [
                'id'         => $user->id,
                'name'       => $user->name,
                'email'      => $user->email,
                'role'       => $user->role,
                'company_id' => $user->company_id,
                'company'    => $company->name,
                'company_name'=> $company->name,
            ],
        ], 201);
    }

    /**
     * Login (works for all roles).
     */
    public function login(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required',
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        if ($user->is_active === false) {
            return response()->json([
                'message' => 'Your account login access has been disabled. Please contact your HR administrator.',
            ], 403);
        }

        $company = $user->company;
        $token   = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user'  => [
                'id'                   => $user->id,
                'name'                 => $user->name,
                'email'                => $user->email,
                'role'                 => $user->role,
                'company_id'           => $user->company_id,
                'company'              => $company?->name,
                'company_name'         => $company?->name,
                'company_status'       => $company?->status,
                'must_change_password' => $user->must_change_password,
            ],
        ]);
    }

    /**
     * Logout.
     */
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Logged out successfully.',
        ]);
    }

    /**
     * Return the authenticated user's profile.
     */
    public function me(Request $request)
    {
        $user    = $request->user();
        $company = $user->company;

        return response()->json([
            'id'             => $user->id,
            'name'           => $user->name,
            'email'          => $user->email,
            'role'           => $user->role,
            'company_id'     => $user->company_id,
            'company'        => $company?->name,
            'company_name'   => $company?->name,
            'company_status' => $company?->status,
        ]);
    }

    /**
     * Forgot password — generate a reset token and send it (fix 3.5).
     * Rate limited by the 'login' limiter (5/min per email+IP) set in bootstrap/app.php.
     * Until email is configured, the token is logged to storage/logs/laravel.log.
     */
    public function forgotPassword(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
        ]);

        $status = Password::sendResetLink(
            $request->only('email')
        );

        // Always return the same message regardless of whether the email exists.
        // This prevents user enumeration — attackers can't probe which emails are registered.
        if ($status === Password::RESET_LINK_SENT) {
            Log::info('Password reset link requested', ['email' => $request->email]);
        }

        return response()->json([
            'message' => 'If an account with that email exists, a password reset link has been sent.',
        ]);
    }

    /**
     * Reset password using the token from the reset email (fix 3.5).
     * Token is validated and consumed by Laravel's Password broker.
     */
    public function resetPassword(Request $request)
    {
        $request->validate([
            'token'                 => 'required|string',
            'email'                 => 'required|email',
            'password'              => 'required|string|min:8|confirmed',
            'password_confirmation' => 'required',
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill([
                    'password'       => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();

                // Revoke all existing tokens so old sessions are invalidated
                $user->tokens()->delete();

                event(new PasswordReset($user));
            }
        );

        if ($status === Password::PASSWORD_RESET) {
            return response()->json([
                'message' => 'Password reset successfully. Please log in with your new password.',
            ]);
        }

        return response()->json([
            'message' => 'Invalid or expired reset token. Please request a new password reset link.',
        ], 422);
    }

    /**
     * Change password — for users who must change their temp password on first login.
     * Also works as a general password change for any authenticated user.
     */
    public function changePassword(Request $request)
    {
        $request->validate([
            'current_password'      => 'required|string',
            'password'              => 'required|string|min:8|confirmed|different:current_password',
            'password_confirmation' => 'required',
        ]);

        $user = $request->user();

        // Verify current password is correct
        if (!Hash::check($request->current_password, $user->password)) {
            return response()->json([
                'message' => 'Current password is incorrect.',
            ], 422);
        }

        $user->forceFill([
            'password'             => Hash::make($request->password),
            'must_change_password' => false,
        ])->save();

        // Revoke all OTHER tokens (keep current session active)
        $user->tokens()->where('id', '!=', $request->user()->currentAccessToken()->id)->delete();

        return response()->json([
            'message' => 'Password changed successfully.',
            'user'    => [
                'id'                   => $user->id,
                'name'                 => $user->name,
                'email'                => $user->email,
                'role'                 => $user->role,
                'company_id'           => $user->company_id,
                'company'              => $user->company?->name,
                'company_name'         => $user->company?->name,
                'must_change_password' => false,
            ],
        ]);
    }
}