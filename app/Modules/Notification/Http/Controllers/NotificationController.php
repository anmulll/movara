<?php

namespace App\Modules\Notification\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Notification\Models\Notification;
use App\Modules\Notification\Services\NotificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class NotificationController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $filter = $request->string('filter')->toString();

        $query = Notification::query()
            ->with('deliveries')
            ->where('recipient_user_id', $user->id)
            ->latest('id');

        if ($filter === 'unread') {
            $query->whereNull('read_at');
        }

        $notifications = $query->limit(100)->get()->map(fn (Notification $n) => [
            'id' => $n->id,
            'event_code' => $n->event_code,
            'title' => $n->title,
            'body' => $n->body,
            'related_type' => $n->related_type,
            'related_id' => $n->related_id,
            'read_at' => $n->read_at?->toDateTimeString(),
            'created_at' => $n->created_at?->toDateTimeString(),
            'deliveries' => $n->deliveries->map(fn ($d) => [
                'channel' => $d->channel->value,
                'status' => $d->status->value,
                'sent_at' => $d->sent_at?->toDateTimeString(),
            ])->values()->all(),
        ]);

        return Inertia::render('notifications/index', [
            'notifications' => $notifications,
            'filter' => $filter === 'unread' ? 'unread' : 'all',
            'unreadCount' => Notification::query()
                ->where('recipient_user_id', $user->id)
                ->whereNull('read_at')
                ->count(),
        ]);
    }

    public function markAsRead(Request $request, Notification $notification, NotificationService $service): RedirectResponse
    {
        Gate::authorize('markAsRead', $notification);
        $service->markAsRead($notification);

        return back()->with('success', 'Notifikasi ditandai sudah dibaca.');
    }

    public function markAllAsRead(Request $request, NotificationService $service): RedirectResponse
    {
        $service->markAllAsRead($request->user());

        return back()->with('success', 'Semua notifikasi ditandai sudah dibaca.');
    }
}
