<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class AuthAndRbacTest extends TestCase
{
    use RefreshDatabase;

    public function test_company_and_hr_registration_login_me_and_logout(): void
    {
        $registerRes = $this->postJson('/api/register', [
            'company_name' => 'Abyssinia Tech PLC',
            'tin_number' => '1020304050',
            'industry' => 'IT & Technology',
            'city' => 'Addis Ababa',
            'address' => 'Bole Medhanialem',
            'phone' => '+251911001122',
            'company_email' => 'info@abyssinia.et',
            'hr_name' => 'Mekdes Tadesse',
            'hr_email' => 'mekdes@abyssinia.et',
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
        ]);

        $registerRes->assertStatus(201)
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role', 'company_id']])
            ->assertJsonPath('user.role', 'hr');

        $loginRes = $this->postJson('/api/login', [
            'email' => 'mekdes@abyssinia.et',
            'password' => 'StrongPass123!',
        ])->assertStatus(200);

        $token = $loginRes->json('token');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/me')
            ->assertStatus(200)
            ->assertJsonPath('email', 'mekdes@abyssinia.et')
            ->assertJsonPath('company_status', 'active');

        $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/logout')
            ->assertStatus(200);

        $this->assertDatabaseCount('personal_access_tokens', 1); // only register token remains
    }

    public function test_change_password_clears_must_change_password_and_revokes_other_tokens(): void
    {
        $user = User::create([
            'name' => 'Temp Officer',
            'email' => 'temp@solopay.et',
            'password' => Hash::make('TempPass123!'),
            'role' => 'bank_officer',
            'must_change_password' => true,
        ]);

        $oldToken = $user->createToken('old_session')->plainTextToken;
        $activeToken = $user->createToken('current_session')->plainTextToken;
        $this->assertEquals(2, $user->tokens()->count());

        $this->withHeader('Authorization', "Bearer {$activeToken}")
            ->postJson('/api/change-password', [
                'current_password' => 'TempPass123!',
                'password' => 'NewSecurePass123!',
                'password_confirmation' => 'NewSecurePass123!',
            ])
            ->assertStatus(200)
            ->assertJsonPath('user.must_change_password', false);

        $this->assertFalse($user->fresh()->must_change_password);
        $this->assertEquals(1, $user->tokens()->count());
        $this->assertNotEmpty($oldToken);
    }

    public function test_forgot_and_reset_password_flow(): void
    {
        $user = User::create([
            'name' => 'Reset User',
            'email' => 'reset@solopay.et',
            'password' => Hash::make('OldPass123!'),
            'role' => 'employee',
        ]);

        // Anti-enumeration: always returns generic 200 for existing or missing emails
        $this->postJson('/api/forgot-password', ['email' => 'nonexistent@solopay.et'])
            ->assertStatus(200);

        $this->postJson('/api/forgot-password', ['email' => 'reset@solopay.et'])
            ->assertStatus(200);

        $token = Password::createToken($user);

        $this->postJson('/api/reset-password', [
            'token' => $token,
            'email' => 'reset@solopay.et',
            'password' => 'ResetPass123!',
            'password_confirmation' => 'ResetPass123!',
        ])->assertStatus(200);

        $this->assertTrue(Hash::check('ResetPass123!', $user->fresh()->password));
    }

    public function test_rbac_blocks_cross_role_access_and_admin_protects_last_bank_officer(): void
    {
        Mail::fake();

        $company = Company::create([
            'name' => 'RBAC Co',
            'tin_number' => '9988776655',
            'industry' => 'Tech',
            'city' => 'Addis Ababa',
            'address' => 'Bole',
            'phone' => '+251911223344',
            'email' => 'rbac@test.et',
        ]);

        $hr = User::create(['name' => 'HR', 'email' => 'hr@rbac.et', 'password' => Hash::make('Pass12345!'), 'role' => 'hr', 'company_id' => $company->id]);
        $bank = User::create(['name' => 'Bank', 'email' => 'bank@rbac.et', 'password' => Hash::make('Pass12345!'), 'role' => 'bank_officer']);
        $admin = User::create(['name' => 'Admin', 'email' => 'admin@rbac.et', 'password' => Hash::make('Pass12345!'), 'role' => 'admin']);
        $emp = User::create(['name' => 'Emp', 'email' => 'emp@rbac.et', 'password' => Hash::make('Pass12345!'), 'role' => 'employee', 'company_id' => $company->id]);

        // HR cannot hit bank, admin, or employee endpoints
        $this->actingAs($hr)->getJson('/api/bank/pending')->assertStatus(403);
        $this->actingAs($hr)->getJson('/api/admin/bank-officers')->assertStatus(403);
        $this->actingAs($hr)->getJson('/api/employee/me')->assertStatus(403);

        // Bank officer cannot hit HR, admin, or employee endpoints
        $this->actingAs($bank)->getJson('/api/employees')->assertStatus(403);
        $this->actingAs($bank)->getJson('/api/admin/bank-officers')->assertStatus(403);
        $this->actingAs($bank)->getJson('/api/employee/me')->assertStatus(403);

        // Employee cannot hit HR, bank, or admin endpoints
        $this->actingAs($emp)->getJson('/api/employees')->assertStatus(403);
        $this->actingAs($emp)->getJson('/api/bank/pending')->assertStatus(403);
        $this->actingAs($emp)->getJson('/api/admin/bank-officers')->assertStatus(403);

        // Admin cannot delete the last remaining bank officer
        $this->actingAs($admin)
            ->deleteJson("/api/admin/bank-officers/{$bank->id}")
            ->assertStatus(422);

        // Admin creates a second officer, then can delete the first
        $created = $this->actingAs($admin)
            ->postJson('/api/admin/bank-officers', [
                'name' => 'Second Officer',
                'email' => 'officer2@rbac.et',
            ])
            ->assertStatus(201);

        $this->actingAs($admin)
            ->deleteJson("/api/admin/bank-officers/{$bank->id}")
            ->assertStatus(200);

        $this->assertDatabaseHas('users', ['id' => $created->json('officer.id')]);
    }
}
