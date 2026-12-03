<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class CheckActiveCompany
{
    public function handle(Request $request, Closure $next): mixed
    {
        $company = $request->user()?->company;

        if ($company && $company->status === 'suspended') {
            return response()->json([
                'message' => 'Your company account is currently suspended. Please contact SoloPay administration.',
            ], 403);
        }

        return $next($request);
    }
}
