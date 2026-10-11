<?php

namespace App\Http\Controllers;

use App\Models\Company;
use App\Services\AuditLogger;
use Illuminate\Http\Request;

class CompanyController extends Controller
{
    /**
     * Return only the authenticated HR user's own company.
     * Prevents HR users from seeing other companies' data (fix 2.5).
     */
    public function index(Request $request)
    {
        $company = Company::where('id', $request->user()->company_id)->first();

        if (!$company) {
            return response()->json(['message' => 'Company not found.'], 404);
        }

        return response()->json($company);
    }

    /**
     * Company creation is handled during registration (AuthController::register).
     * This endpoint is intentionally disabled to prevent duplicate company creation.
     */
    public function store(Request $request)
    {
        return response()->json([
            'message' => 'Company registration is done via /register. This endpoint is disabled.',
        ], 405);
    }

    /**
     * Show a single company — only if it belongs to the authenticated user.
     */
    public function show(Request $request, Company $company)
    {
        $this->authorizeCompany($request, $company);

        return response()->json($company->load('employees'));
    }

    /**
     * Update company details — strict validation, no mass-assignment (fix 2.4).
     * Only the HR user's own company can be updated.
     */
    public function update(Request $request, Company $company)
    {
        $this->authorizeCompany($request, $company);

        $validated = $request->validate([
            'name'                => 'sometimes|required|string|max:255',
            'phone'               => 'sometimes|required|string|max:20',
            'address'             => 'sometimes|required|string|max:255',
            'industry'            => 'sometimes|required|string|max:100',
            'city'                => 'sometimes|required|string|max:100',
            'bank_name'           => 'sometimes|required|string|max:100',
            'bank_account_number' => 'sometimes|required|string|max:50',
            'logo_url'            => 'sometimes|nullable|url|max:500',

            // email and tin_number changes must be unique but exclude current record
            'email'      => 'sometimes|required|email|unique:companies,email,' . $company->id,
            'tin_number' => 'sometimes|required|string|unique:companies,tin_number,' . $company->id,

            // status and id are NOT accepted — HR cannot change their own company status
        ]);

        $old = $company->only(['name', 'tin_number', 'industry', 'city', 'address', 'phone', 'email', 'bank_name', 'bank_account_number', 'logo_url']);
        $company->update($validated);

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'update_company',
            model: Company::class,
            modelId: $company->id,
            old: $old,
            new: $company->fresh()->only(['name', 'tin_number', 'industry', 'city', 'address', 'phone', 'email', 'bank_name', 'bank_account_number', 'logo_url'])
        );

        return response()->json([
            'message' => 'Company updated successfully.',
            'company' => $company->fresh(),
        ]);
    }

    /**
     * Soft-suspend a company instead of hard-deleting it.
     * Only the HR user's own company can be affected.
     * Hard delete is intentionally prevented — financial records must be preserved.
     */
    public function destroy(Request $request, Company $company)
    {
        $this->authorizeCompany($request, $company);

        $company->update(['status' => 'suspended']);

        AuditLogger::log(
            userId: $request->user()->id,
            action: 'suspend_company',
            model: Company::class,
            modelId: $company->id,
            old: ['status' => 'active'],
            new: ['status' => 'suspended']
        );

        return response()->json([
            'message' => 'Company suspended. All records have been preserved.',
        ]);
    }

    /**
     * Ownership guard — abort with 403 if the company doesn't belong to this user.
     * Called at the start of every method that touches a specific company.
     */
    private function authorizeCompany(Request $request, Company $company): void
    {
        if ($request->user()->company_id !== $company->id) {
            abort(403, 'You do not have permission to access this company.');
        }
    }
}
