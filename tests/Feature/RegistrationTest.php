<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_anyone_can_register_as_a_member(): void
    {
        $this->post('/register', [
            'name' => 'Jane Student',
            'email' => '2400799999@mubs.ac.ug',
            'phone' => '0772123456',
            'type' => 'student',
            'member_no' => '2400799999',
            'programme' => 'BBC',
            'date_of_birth' => '2004-05-01',
            'year_of_study' => 2,
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ])->assertRedirect('/dashboard');

        $user = User::where('email', '2400799999@mubs.ac.ug')->first();
        $this->assertAuthenticatedAs($user);
        $this->assertSame('member', $user->role);
        $this->assertSame('2400799999', $user->member->member_no);
        $this->get('/dashboard')->assertOk()->assertSee('2400799999');
    }

    public function test_library_number_is_generated_when_blank(): void
    {
        $this->post('/register', [
            'name' => 'Staff Person', 'email' => 'j.okello@mubs.ac.ug', 'phone' => '0701234567', 'type' => 'staff',
            'programme' => 'Faculty of Computing', 'date_of_birth' => '1985-01-01',
            'password' => 'secret123', 'password_confirmation' => 'secret123',
        ])->assertRedirect('/dashboard');

        $this->assertStringStartsWith('STF', User::where('email', 'j.okello@mubs.ac.ug')->first()->member->member_no);
    }

    public function test_registration_rejects_duplicates_and_bad_input(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $this->post('/register', [
            'name' => '', 'email' => 'taken@example.com', 'phone' => 'abc', 'type' => 'alien',
            'password' => 'short', 'password_confirmation' => 'different',
        ])->assertSessionHasErrors(['name', 'email', 'phone', 'type', 'password', 'programme', 'date_of_birth']);
    }

    public function test_login_and_suspended_accounts(): void
    {
        $user = User::factory()->create(['email' => 'a@example.com', 'password' => 'password']);

        $this->post('/login', ['email' => 'a@example.com', 'password' => 'wrong'])->assertSessionHasErrors('email');
        $this->post('/login', ['email' => 'a@example.com', 'password' => 'password'])->assertRedirect('/dashboard');
        $this->post('/logout');

        $user->update(['status' => 'suspended']);
        $this->post('/login', ['email' => 'a@example.com', 'password' => 'password'])->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_login_limit_is_per_account_not_per_shared_ip(): void
    {
        User::factory()->create(['email' => 'a@example.com', 'password' => 'password']);
        User::factory()->create(['email' => 'b@example.com', 'password' => 'password']);

        foreach (range(1, 10) as $_) {
            $this->post('/login', ['email' => 'a@example.com', 'password' => 'wrong']);
        }
        $this->post('/login', ['email' => 'a@example.com', 'password' => 'wrong'])->assertStatus(429);

        // Another student on the same campus IP can still log in and reset a password.
        $this->post('/login', ['email' => 'b@example.com', 'password' => 'password'])->assertRedirect('/dashboard');
        $this->post('/logout');
        $this->post('/forgot-password', ['email' => 'b@example.com'])->assertSessionHas('success');
    }
}
