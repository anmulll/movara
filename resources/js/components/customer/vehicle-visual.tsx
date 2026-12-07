import { cn } from '@/lib/utils';

const VEHICLE_IMAGES: Record<string, { src: string; webp: string; alt: string; accent: string }> = {
    SUV: {
        src: '/images/movara/fleet-suv.jpg',
        webp: '/images/movara/fleet-suv.webp',
        alt: 'Armada SUV MOVARA',
        accent: 'from-amber-500/10 via-transparent to-neutral-950/20',
    },
    CITY: {
        src: '/images/movara/fleet-city.jpg',
        webp: '/images/movara/fleet-city.webp',
        alt: 'Armada City Car MOVARA',
        accent: 'from-sky-500/10 via-transparent to-neutral-950/20',
    },
    MPV: {
        src: '/images/movara/fleet-mpv.jpg',
        webp: '/images/movara/fleet-mpv.webp',
        alt: 'Armada MPV Keluarga MOVARA',
        accent: 'from-emerald-500/10 via-transparent to-neutral-950/20',
    },
};

export function resolveVehicleImage(categoryCode?: string) {
    const normalized = (categoryCode ?? 'MPV').toUpperCase();
    if (normalized.includes('SUV')) return VEHICLE_IMAGES.SUV;
    if (normalized.includes('CITY') || normalized.includes('HATCH') || normalized.includes('COMPACT')) return VEHICLE_IMAGES.CITY;
    return VEHICLE_IMAGES.MPV;
}

export function VehicleVisual({
    categoryCode,
    alt,
    className,
}: {
    categoryCode?: string;
    alt?: string;
    className?: string;
}) {
    const asset = resolveVehicleImage(categoryCode);

    return (
        <div
            className={cn(
                'group/visual relative flex items-center justify-center overflow-hidden bg-neutral-100 dark:bg-neutral-900',
                className,
            )}
        >
            <picture className="h-full w-full">
                <source srcSet={asset.webp} type="image/webp" />
                <img
                    src={asset.src}
                    alt={alt ?? asset.alt}
                    width={960}
                    height={536}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover/visual:scale-105 group-hover:scale-105"
                />
            </picture>
            <div className={cn('pointer-events-none absolute inset-0 bg-gradient-to-t', asset.accent)} />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/20 to-transparent" />
        </div>
    );
}
