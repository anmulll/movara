import { PageHeader, PageShell } from '@/components/studio-ui';
import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';
import { Lock, Palette, User } from 'lucide-react';

const sidebarNavItems = [
    {
        title: 'Profil',
        url: '/settings/profile',
        icon: User,
    },
    {
        title: 'Kata Sandi',
        url: '/settings/password',
        icon: Lock,
    },
    {
        title: 'Tampilan & Tema',
        url: '/settings/appearance',
        icon: Palette,
    },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';

    return (
        <PageShell className="max-w-5xl">
            <PageHeader
                title="Pengaturan Akun"
                description="Kelola informasi profil, keamanan kata sandi, dan preferensi tampilan MOVARA Anda."
            />

            <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
                <aside className="w-full shrink-0 lg:w-56">
                    <nav className="bg-card flex flex-row gap-1 overflow-x-auto rounded-xl border p-1.5 lg:flex-col">
                        {sidebarNavItems.map((item) => {
                            const active = currentPath === item.url;
                            return (
                                <Link
                                    key={item.url}
                                    href={item.url}
                                    prefetch
                                    className={cn(
                                        'flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                                        active
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                    )}
                                >
                                    <item.icon className="size-4 shrink-0" />
                                    <span>{item.title}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </aside>

                <div className="min-w-0 flex-1 space-y-6">{children}</div>
            </div>
        </PageShell>
    );
}
