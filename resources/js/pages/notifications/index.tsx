import { FlashBanner } from '@/components/flash-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { Bell, CheckCheck } from 'lucide-react';

interface DeliveryItem {
    channel: string;
    status: string;
    sent_at: string | null;
}

interface NotificationItem {
    id: number;
    event_code: string;
    title: string;
    body: string;
    related_type: string | null;
    related_id: number | null;
    read_at: string | null;
    created_at: string | null;
    deliveries: DeliveryItem[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Notifikasi', href: '/notifications' },
];

function deliveryVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    if (status === 'sent') return 'default';
    if (status === 'failed') return 'destructive';
    return 'secondary';
}

export default function NotificationsIndex({
    notifications,
    filter,
    unreadCount,
}: {
    notifications: NotificationItem[];
    filter: 'all' | 'unread';
    unreadCount: number;
}) {
    const switchFilter = (next: 'all' | 'unread') => {
        router.get('/notifications', next === 'unread' ? { filter: 'unread' } : {}, { preserveState: true });
    };

    const markRead = (id: number) => {
        router.post(`/notifications/${id}/read`, {}, { preserveScroll: true });
    };

    const markAllRead = () => {
        router.post('/notifications/read-all', {}, { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Notifikasi" />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <FlashBanner />

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                            <Bell className="h-5 w-5" /> Inbox Notifikasi
                            {unreadCount > 0 && <Badge>{unreadCount} belum dibaca</Badge>}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Pemberitahuan aktivitas booking, pembayaran, pickup/return, maintenance, risiko, dan geofence.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            size="sm"
                            variant={filter === 'all' ? 'default' : 'outline'}
                            onClick={() => switchFilter('all')}
                        >
                            Semua
                        </Button>
                        <Button
                            size="sm"
                            variant={filter === 'unread' ? 'default' : 'outline'}
                            onClick={() => switchFilter('unread')}
                        >
                            Belum Dibaca
                        </Button>
                        <Button
                            size="sm"
                            variant="secondary"
                            disabled={unreadCount === 0}
                            onClick={markAllRead}
                        >
                            <CheckCheck className="mr-1.5 h-4 w-4" /> Tandai Semua Dibaca
                        </Button>
                    </div>
                </div>

                {notifications.length === 0 ? (
                    <Card>
                        <CardContent className="py-10 text-center text-sm text-muted-foreground">
                            {filter === 'unread'
                                ? 'Tidak ada notifikasi yang belum dibaca.'
                                : 'Belum ada notifikasi untuk akun Anda.'}
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-3">
                        {notifications.map((item) => (
                            <Card key={item.id} className={item.read_at ? 'opacity-80' : 'border-primary/40'}>
                                <CardHeader className="pb-2">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div>
                                            <CardTitle className="flex items-center gap-2 text-base">
                                                {item.title}
                                                {!item.read_at && <Badge>Baru</Badge>}
                                            </CardTitle>
                                            <CardDescription>
                                                {item.event_code} • {item.created_at ?? '-'}
                                            </CardDescription>
                                        </div>
                                        {!item.read_at && (
                                            <Button size="sm" variant="outline" onClick={() => markRead(item.id)}>
                                                Tandai Dibaca
                                            </Button>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-2 text-sm">
                                    <p>{item.body}</p>
                                    {item.deliveries.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            {item.deliveries.map((d, idx) => (
                                                <Badge key={idx} variant={deliveryVariant(d.status)}>
                                                    {d.channel}: {d.status}
                                                </Badge>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
