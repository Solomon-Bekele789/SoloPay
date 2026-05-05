<?php

namespace App\Http\Controllers;

use App\Models\Company;
use Illuminate\Http\Request;

class CompanyController extends Controller
{
    public function index()
    {
        return response()->json(Company::all());
    }

    public function store(Request $request)
    {
        $request->validate([
            'name'                => 'required|string',
            'email'               => 'required|email|unique:companies',
            'phone'               => 'required|string',
            'address'             => 'required|string',
            'tin_number'          => 'required|string|unique:companies',
            'bank_name'           => 'required|string',
            'bank_account_number' => 'required|string',
        ]);

        $company = Company::create($request->all());

        return response()->json([
            'message' => 'Company registered successfully',
            'company' => $company,
        ], 201);
    }

    public function show(Company $company)
    {
        return response()->json($company->load('employees'));
    }

    public function update(Request $request, Company $company)
    {
        $company->update($request->all());

        return response()->json([
            'message' => 'Company updated successfully',
            'company' => $company,
        ]);
    }

    public function destroy(Company $company)
    {
        $company->delete();

        return response()->json([
            'message' => 'Company deleted successfully',
        ]);
    }
}