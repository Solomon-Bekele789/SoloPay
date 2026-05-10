<?php
// app/Http/Controllers/AuthController.php

namespace App\Http\Controllers;

use App\Models\Company;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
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

        if (!Auth::attempt($request->only('email', 'password'))) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        $user    = Auth::user();
        $company = $user->company;
        $token   = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user'  => [
                'id'         => $user->id,
                'name'       => $user->name,
                'email'      => $user->email,
                'role'       => $user->role,
                'company_id' => $user->company_id,
                'company'    => $company?->name,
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
}