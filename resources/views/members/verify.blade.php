<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>Library card · {{ $member->user->name }}</title>
    <link rel="icon" href="{{ asset('images/favicon.png') }}">
    <link href="{{ asset('vendor/bootstrap/bootstrap.min.css') }}" rel="stylesheet">
    <link href="{{ asset('vendor/bootstrap-icons/bootstrap-icons.min.css') }}" rel="stylesheet">
    <link href="{{ asset('css/smartlib.css') }}" rel="stylesheet">
</head>
<body>
@php($user = $member->user)
<main class="py-4">
    <div class="container" style="max-width:480px">
        <div class="card overflow-hidden">
            <div class="sl-hero p-4 text-center" style="border-radius:0">
                <img src="{{ asset('images/mubs-logo.png') }}" alt="MUBS logo" style="width:84px;height:84px;background:#fff;border-radius:50%;padding:3px">
                <div class="fw-bold mt-2">Makerere University Business School</div>
                <div class="small opacity-75">{{ \App\Support\LibrarySettings::get('library_name') }} · Library card check</div>
            </div>
            <div class="card-body text-center p-4">
                @if($user->photoUrl())
                    <img src="{{ $user->photoUrl() }}" alt="{{ $user->name }}" class="avatar avatar-ring mb-3" style="width:120px;height:120px">
                @else
                    <span class="avatar avatar-ring mb-3" style="width:120px;height:120px;font-size:2.6rem">{{ $user->initials() }}</span>
                @endif
                <h3 class="mb-1">{{ $user->name }}</h3>
                <div class="mb-3">
                    @if($valid)
                        <span class="badge bg-success fs-6"><i class="bi bi-patch-check-fill"></i> Valid library member</span>
                    @elseif(! $user->isActive())
                        <span class="badge bg-danger fs-6"><i class="bi bi-x-octagon-fill"></i> Account suspended</span>
                    @else
                        <span class="badge bg-danger fs-6"><i class="bi bi-x-octagon-fill"></i> Membership expired</span>
                    @endif
                </div>
                <table class="table text-start mb-0">
                    <tr><th>{{ $member->type === 'student' ? 'Student number' : 'Staff number' }}</th><td>{{ $member->member_no }}</td></tr>
                    <tr><th>Category</th><td>{{ $member->type === 'student' ? 'Student' : 'Lecturer / staff' }}</td></tr>
                    <tr><th>{{ $member->type === 'student' ? 'Course' : 'Department' }}</th><td>{{ $member->programme ?: '—' }}</td></tr>
                    @if($member->type === 'student')
                        <tr><th>Year of study</th><td>{{ $member->year_of_study ? 'Year '.$member->year_of_study : '—' }}</td></tr>
                    @endif
                    <tr><th>Age</th><td>{{ $member->age() !== null ? $member->age().' years' : '—' }}</td></tr>
                    <tr><th>Email</th><td>{{ $user->email }}</td></tr>
                    <tr><th>Valid until</th><td>{{ $member->expiry_date?->format('d M Y') ?? '—' }}</td></tr>
                </table>
            </div>
        </div>
        <p class="text-center small text-muted mt-3">This page was opened from the QR code on a MUBS Library card.</p>
    </div>
</main>
</body>
</html>
