<?php

namespace App\Http\Controllers;

use App\Models\Member;

/**
 * Page opened when a library card's QR code is scanned with a phone.
 * Reached only through the signed link printed on the card.
 */
class CardController extends Controller
{
    public function __invoke(string $member)
    {
        $member = Member::with('user')->where('member_no', $member)->firstOrFail();

        return view('members.verify', [
            'member' => $member,
            'valid' => $member->user->isActive() && ! $member->isExpired(),
        ]);
    }
}
