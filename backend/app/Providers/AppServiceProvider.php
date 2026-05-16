<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Safety net: force debug OFF in production even if .env is misconfigured.
        // This prevents stack traces, credentials, and internal paths from
        // being exposed to the public if APP_DEBUG is accidentally left as true.
        if ($this->app->environment('production')) {
            config(['app.debug' => false]);
        }
    }
}
