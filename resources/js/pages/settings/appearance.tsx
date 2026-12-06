import { Head } from '@inertiajs/react';

import AppearanceTabs from '@/components/appearance-tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { type ColorPreset, useAppearance } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Tampilan & Tema',
        href: '/settings/appearance',
    },
];

const PRESETS: { id: ColorPreset; label: string; desc: string; swatch: string }[] = [
    { id: 'default', label: 'Klasik', desc: 'Tampilan monokrom bersih', swatch: 'bg-neutral-900 dark:bg-neutral-100' },
    { id: 'tangerine', label: 'Oranye Hangat', desc: 'Nuansa oranye cerah', swatch: 'bg-orange-600' },
    { id: 'soft-pop', label: 'Ungu Modern', desc: 'Nuansa ungu lembut', swatch: 'bg-violet-600' },
];

export default function Appearance() {
    const { preset, updatePreset } = useAppearance();

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Tampilan & Tema" />

            <SettingsLayout>
                <Card className="metric-card-surface">
                    <CardHeader>
                        <CardTitle>Mode Tampilan</CardTitle>
                        <CardDescription>Pilih mode terang, gelap, atau ikuti preferensi sistem perangkat Anda.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <AppearanceTabs />
                    </CardContent>
                </Card>

                <Card className="metric-card-surface">
                    <CardHeader>
                        <CardTitle>Preset Warna MOVARA</CardTitle>
                        <CardDescription>Sesuaikan palet warna aksen yang diterapkan ke seluruh halaman.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-3 sm:grid-cols-3">
                            {PRESETS.map((item) => {
                                const active = preset === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => updatePreset(item.id)}
                                        className={cn(
                                            'interactive-card flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all',
                                            active ? 'border-primary bg-primary/5 ring-primary/20 ring-1' : 'bg-card hover:bg-muted/40',
                                        )}
                                    >
                                        <span className={cn('size-5 shrink-0 rounded-full border', item.swatch)} />
                                        <div>
                                            <div className="text-sm font-medium">{item.label}</div>
                                            <div className="text-muted-foreground text-xs">{item.desc}</div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>
            </SettingsLayout>
        </AppLayout>
    );
}
