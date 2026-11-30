<?php

namespace Tests\Feature;

use App\Models\Copy;
use App\Models\LibraryNotification;
use App\Models\Member;
use App\Models\Reservation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MubsFeaturesTest extends TestCase
{
    use RefreshDatabase;

    protected function register(array $overrides): \Illuminate\Testing\TestResponse
    {
        return $this->post('/register', $overrides + [
            'name' => 'Test Person', 'phone' => '0772123456', 'type' => 'student',
            'programme' => 'Bachelor of Business Computing', 'date_of_birth' => '2004-05-01', 'year_of_study' => 3,
            'password' => 'secret123', 'password_confirmation' => 'secret123',
        ]);
    }

    public function test_only_mubs_emails_can_register(): void
    {
        $this->register(['email' => 'someone@gmail.com'])->assertSessionHasErrors('email');
        $this->register(['email' => 'jane@mubs.ac.ug'])->assertSessionHasErrors('email'); // students need their number
        $this->register(['email' => '240072528@mubs.ac.ug'])->assertSessionHasErrors('email'); // 9 digits
        $this->register(['email' => 'someone@gmail.com', 'type' => 'staff'])->assertSessionHasErrors('email');
        $this->assertSame(0, User::count());
    }

    public function test_student_number_email_becomes_library_number(): void
    {
        $this->register(['email' => '2400725284@MUBS.ac.ug', 'member_no' => 'IGNORED'])->assertRedirect('/dashboard');

        $user = User::first();
        $this->assertSame('2400725284@mubs.ac.ug', $user->email);
        $this->assertSame('2400725284', $user->member->member_no);
    }

    public function test_lecturers_can_use_any_mubs_email(): void
    {
        $this->register(['email' => 'j.okello@mubs.ac.ug', 'type' => 'staff', 'year_of_study' => null])->assertRedirect('/dashboard');
        $this->assertSame('staff', User::first()->member->type);
    }

    public function test_students_cannot_change_their_email(): void
    {
        $this->register(['email' => '2400725284@mubs.ac.ug']);
        $user = User::first();

        $this->actingAs($user)->put('/profile', ['name' => 'X', 'email' => '2400799999@mubs.ac.ug', 'phone' => '0772123456', 'year_of_study' => 3])
            ->assertSessionHasErrors('email');
        $this->assertSame('2400725284', $user->fresh()->member->member_no);
    }

    public function test_scanning_the_card_qr_opens_the_students_details(): void
    {
        $this->register(['email' => '2400725284@mubs.ac.ug', 'name' => 'Agatha Ainembabazi']);
        $member = Member::first();
        $url = $member->cardUrl();

        $this->assertStringContainsString('/card/2400725284', $url);
        $this->actingAs($member->user)->get('/my/card')->assertOk()->assertSee('<svg', false);

        auth()->logout();
        $this->get($url)->assertOk()
            ->assertSee('Agatha Ainembabazi')->assertSee('2400725284')
            ->assertSee('Bachelor of Business Computing')->assertSee('Year 3')->assertSee('Valid library member');

        // Without the signature (or with a guessed number) the page is refused.
        $this->get('/card/2400725284')->assertForbidden();
    }

    public function test_counter_scanner_accepts_the_card_link(): void
    {
        $this->register(['email' => '2400725284@mubs.ac.ug']);
        auth()->logout();
        $member = Member::first();
        $librarian = User::factory()->librarian()->create(['email' => 'librarian@mubs.ac.ug']);
        $copy = Copy::factory()->create();

        $this->actingAs($librarian)->getJson('/admin/circulation/lookup?code='.urlencode($member->cardUrl()))
            ->assertOk()->assertJson(['kind' => 'member', 'member_no' => '2400725284']);
        $this->actingAs($librarian)->post('/admin/circulation/issue', ['member_no' => $member->cardUrl(), 'copy_code' => $copy->code])
            ->assertSessionHasNoErrors();
        $this->assertSame('on_loan', $copy->fresh()->status);
    }

    public function test_member_is_told_where_to_collect_a_reserved_book(): void
    {
        $librarian = User::factory()->librarian()->create();
        $copy = Copy::factory()->create();
        $borrower = Member::factory()->create();
        $waiting = Member::factory()->create();
        $this->actingAs($librarian)->post('/admin/circulation/issue', ['member_no' => $borrower->member_no, 'copy_code' => $copy->code]);

        $this->actingAs($waiting->user)->get('/my/reservations')->assertSee('Circulation Desk');
        $this->actingAs($waiting->user)->post("/my/reservations/{$copy->book_id}")->assertSessionHas('success', fn ($m) => str_contains($m, 'Circulation Desk'));

        $this->actingAs($librarian)->post('/admin/circulation/return', ['copy_code' => $copy->code]);

        $this->assertSame('ready', Reservation::first()->status);
        $sms = LibraryNotification::where('user_id', $waiting->user_id)->where('channel', 'sms')->first();
        $this->assertStringContainsString('Circulation Desk', $sms->message);
        $this->assertStringContainsString($copy->code, $sms->message);
        $this->actingAs($waiting->user)->get('/my/reservations')->assertSee('Where:')->assertSee($copy->code);
    }

    public function test_admin_can_change_pickup_location(): void
    {
        $admin = User::factory()->admin()->create();
        $values = \App\Support\LibrarySettings::DEFAULTS;
        $values['pickup_location'] = 'Room 2, Library Ground Floor';

        $this->actingAs($admin)->put('/admin/settings', $values)->assertSessionHasNoErrors();
        \App\Support\LibrarySettings::flush();
        $this->assertSame('Room 2, Library Ground Floor', \App\Support\LibrarySettings::get('pickup_location'));
    }

    public function test_logo_appears_on_pages(): void
    {
        $this->get('/')->assertSee('images/mubs-logo.png')->assertSee('images/favicon.png');
        $this->get('/login')->assertSee('images/mubs-logo.png');
    }
}
