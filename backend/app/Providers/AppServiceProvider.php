<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Force debug OFF in production
        if ($this->app->environment('production')) {
            config(['app.debug' => false]);
        }

        // 5 login attempts per minute per email+IP
        RateLimiter::for('login', function (Request $request) {
            $key = $request->input('email').'|'.$request->ip();
            return Limit::perMinute(5)->by($key)->response(function () {
                return response()->json([
                    'message' => 'Too many login attempts. Please wait 60 seconds.',
                ], 429);
            });
        });

        // 3 registration attempts per minute per IP
        RateLimiter::for('register', function (Request $request) {
            return Limit::perMinute(3)->by($request->ip())->response(function () {
                return response()->json([
                    'message' => 'Too many registration attempts. Please wait 60 seconds.',
                ], 429);
            });
        });
    }
}