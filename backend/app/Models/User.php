<?php

namespace App\Models;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'company_id',
        'role',
        'must_change_password',
        'is_active',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'email_verified_at'    => 'datetime',
        'password'             => 'hashed',
        'must_change_password' => 'boolean',
        'is_active'            => 'boolean',
    ];

    public function company()
    {
        return $this->belongsTo(Company::class);
    }

    /**
     * Override the default reset link to point to the FRONTEND URL,
     * not APP_URL (the backend). Without this, Laravel sends
     * http://localhost:8000/reset-password which is wrong.
     *
     * The frontend ResetPassword.jsx reads ?token= and ?email= from the URL.
     */
    public function sendPasswordResetNotification(#[\SensitiveParameter] $token): void
    {
        $frontendUrl = rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/');
        $email       = urlencode($this->email);

        $resetUrl = "{$frontendUrl}/reset-password?token={$token}&email={$email}";

        // Log the URL so it can be used during development (before email is wired up)
        \Illuminate\Support\Facades\Log::info('Password reset link generated', [
            'email'     => $this->email,
            'reset_url' => $resetUrl,
        ]);

        // Send the notification (URL formatted via ResetPassword::createUrlUsing in AppServiceProvider)
        $this->notify(new ResetPassword($token));
    }
}