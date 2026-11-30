@extends('layouts.app')
@section('title', 'My reservations')
@section('content')
<h3 class="mb-2">My reservations</h3>
<div class="alert alert-info d-flex gap-2"><i class="bi bi-geo-alt-fill"></i><div>Reserved books are collected from the <strong>{{ \App\Support\LibrarySettings::get('pickup_location') }}</strong>. You get an SMS when your book is ready.</div></div>
<div class="card shadow-sm">
    <table class="table mb-0">
        <thead><tr><th>Title</th><th>Reserved</th><th>Status</th><th></th></tr></thead>
        <tbody>
        @forelse($reservations as $r)
            <tr>
                <td><a href="{{ route('catalog.show', $r->book) }}">{{ $r->book->title }}</a></td>
                <td>{{ $r->created_at->format('d M Y') }}</td>
                <td>
                    @switch($r->status)
                        @case('ready')<span class="badge bg-success">Ready — collect by {{ $r->expires_at->format('d M Y') }}</span>
                            <div class="small mt-1"><i class="bi bi-geo-alt-fill text-danger"></i> <strong>Where:</strong> {{ $r->pickupLocation() }}@if($r->copy)<br><i class="bi bi-upc-scan"></i> Held copy <code>{{ $r->copy->code }}</code> — show your library card at the desk.@endif</div>@break
                        @case('waiting')<span class="badge bg-secondary">Waiting · #{{ $r->position() }} in line</span>
                            <div class="small text-muted mt-1"><i class="bi bi-geo-alt"></i> When ready, it will be held at the {{ $r->pickupLocation() }}. We will SMS you.</div>@break
                        @default<span class="badge bg-light text-dark border">{{ ucfirst($r->status) }}</span>
                    @endswitch
                </td>
                <td class="text-end">
                    @if($r->isOpen())
                        <form method="POST" action="{{ route('my.reservations.destroy', $r) }}" onsubmit="return confirm('Cancel this reservation?')">@csrf @method('DELETE')
                            <button class="btn btn-sm btn-outline-danger">Cancel</button></form>
                    @endif
                </td>
            </tr>
        @empty
            <tr><td colspan="4" class="text-muted text-center py-3">You have not reserved any books. Reserve books that are on loan from the catalogue.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>
<div class="mt-3">{{ $reservations->links('pagination::bootstrap-5') }}</div>
@endsection
