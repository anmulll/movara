import { FlashBanner } from '@/components/flash-banner';
import { EmptyState, PageHeader, PageShell, StatusBadge } from '@/components/studio-ui';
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
            <PageShell>
                <FlashBanner />

                <PageHeader
                    title="Inbox Notifikasi"
                    description="Pemberitahuan aktivitas booking, pembayaran, pickup/return, maintenance, risiko, dan geofence."
                    badge={unreadCount > 0 ? <Badge>{unreadCount} belum dibaca</Badge> : undefined}
                    actions={
                        <>
                            <div className="border-border inline-flex rounded-lg border p-0.5">
                                <Button
                                    size="sm"
                                    variant={filter === 'all' ? 'secondary' : 'ghost'}
                                    onClick={() => switchFilter('all')}
                                >
                                    Semua
                                </Button>
                                <Button
                                    size="sm"
                                    variant={filter === 'unread' ? 'secondary' : 'ghost'}
                                    onClick={() => switchFilter('unread')}
                                >
                                    Belum Dibaca
                                </Button>
                            </div>
                            <Button size="sm" variant="outline" disabled={unreadCount === 0} onClick={markAllRead}>
                                <CheckCheck className="size-4" /> Tandai Semua Dibaca
                            </Button>
                        </>
                    }
                />

                {notifications.length === 0 ? (
                    <Card>
                        <EmptyState
                            icon={Bell}
                            title={filter === 'unread' ? 'Semua Notifikasi Sudah Dibaca' : 'Belum Ada Notifikasi'}
                            description={
                                filter === 'unread'
                                    ? 'Tidak ada notifikasi yang belum dibaca saat ini.'
                                    : 'Pemberitahuan sistem akan muncul di sini saat ada aktivitas baru.'
                            }
                        />
                    </Card>
                ) : (
                    <div className="space-y-3">
                        {notifications.map((item) => (
                            <Card
                                key={item.id}
                                className={item.read_at ? 'opacity-80' : 'metric-card-surface border-primary/40'}
                            >
                                <CardHeader className="pb-2">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div>
                                            <CardTitle className="flex items-center gap-2 text-base">
                                                {item.title}
                                                {!item.read_at && <StatusBadge status="info" label="Baru" />}
                                            </CardTitle>
                                            <CardDescription className="mt-0.5 text-xs">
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
                                    <p className="leading-relaxed">{item.body}</p>
                                    {item.deliveries.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            {item.deliveries.map((d, idx) => (
                                                <StatusBadge
                                                    key={idx}
                                                    status={d.status}
                                                    label={`${d.channel}: ${d.status}`}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </PageShell>
        </AppLayout>
    );
}
