import { cn } from '@/lib/utils';

export function VehicleVisual({
    categoryCode,
    className,
}: {
    categoryCode?: string;
    className?: string;
}) {
    const code = (categoryCode ?? 'MPV').toUpperCase();

    const gradient =
        code === 'SUV'
            ? 'from-amber-500/18 via-orange-500/8 to-transparent'
            : code === 'CITY'
              ? 'from-sky-500/18 via-indigo-500/8 to-transparent'
              : 'from-emerald-500/18 via-teal-500/8 to-transparent';

    return (
        <div
            className={cn(
                'relative flex items-center justify-center overflow-hidden bg-gradient-to-br',
                gradient,
                className,
            )}
        >
            <div
                className="pointer-events-none absolute -bottom-6 h-12 w-3/4 rounded-full blur-xl"
                style={{ backgroundColor: 'color-mix(in srgb, var(--foreground) 12%, transparent)' }}
            />
            {code === 'SUV' ? (
                <svg viewBox="0 0 260 110" className="relative z-10 h-24 w-56 text-foreground/85" fill="none">
                    <path
                        d="M28 74 H232 C237 74 240 70 240 65 V52 C240 46 234 42 224 41 L194 37 L166 19 C161 16 154 15 146 15 H72 C62 15 54 19 48 28 L34 45 L24 48 C19 50 18 55 18 62 V66 C18 71 22 74 28 74 Z"
                        fill="currentColor"
                        fillOpacity="0.1"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M64 38 H114 V22 H74 C68 22 65 25 64 38 Z M124 22 V38 H181 L160 23 C156 22 152 22 146 22 H124 Z"
                        fill="currentColor"
                        fillOpacity="0.16"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                    />
                    <circle cx="66" cy="76" r="15" fill="var(--card)" stroke="currentColor" strokeWidth="3.2" />
                    <circle cx="66" cy="76" r="6" fill="currentColor" fillOpacity="0.35" />
                    <circle cx="194" cy="76" r="15" fill="var(--card)" stroke="currentColor" strokeWidth="3.2" />
                    <circle cx="194" cy="76" r="6" fill="currentColor" fillOpacity="0.35" />
                    <path d="M224 49 H238" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
                </svg>
            ) : code === 'CITY' ? (
                <svg viewBox="0 0 260 110" className="relative z-10 h-24 w-56 text-foreground/85" fill="none">
                    <path
                        d="M36 75 H224 C230 75 234 71 234 65 V56 C234 49 227 45 216 43 L188 39 L158 22 C152 19 144 18 135 18 H88 C74 18 62 24 52 38 L34 47 C29 50 26 55 26 62 V67 C26 72 30 75 36 75 Z"
                        fill="currentColor"
                        fillOpacity="0.1"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M68 40 H116 V24 H90 C80 24 73 29 68 40 Z M126 24 V40 H176 L152 25 C148 24 142 24 136 24 H126 Z"
                        fill="currentColor"
                        fillOpacity="0.16"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                    />
                    <circle cx="72" cy="77" r="13.5" fill="var(--card)" stroke="currentColor" strokeWidth="3.2" />
                    <circle cx="72" cy="77" r="5" fill="currentColor" fillOpacity="0.35" />
                    <circle cx="190" cy="77" r="13.5" fill="var(--card)" stroke="currentColor" strokeWidth="3.2" />
                    <circle cx="190" cy="77" r="5" fill="currentColor" fillOpacity="0.35" />
                    <path d="M218 51 H232" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
                </svg>
            ) : (
                <svg viewBox="0 0 260 110" className="relative z-10 h-24 w-56 text-foreground/85" fill="none">
                    <path
                        d="M26 75 H232 C238 75 241 71 241 65 V54 C241 47 234 43 222 41 L190 36 L160 19 C154 16 146 15 136 15 H64 C52 15 44 21 38 32 L26 48 C22 52 20 57 20 64 V67 C20 72 22 75 26 75 Z"
                        fill="currentColor"
                        fillOpacity="0.1"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M52 38 H98 V22 H66 C58 22 54 27 52 38 Z M108 22 V38 H146 V22 H108 Z M156 22 V38 H180 L158 23 Z"
                        fill="currentColor"
                        fillOpacity="0.16"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                    />
                    <circle cx="68" cy="77" r="14" fill="var(--card)" stroke="currentColor" strokeWidth="3.2" />
                    <circle cx="68" cy="77" r="5.5" fill="currentColor" fillOpacity="0.35" />
                    <circle cx="194" cy="77" r="14" fill="var(--card)" stroke="currentColor" strokeWidth="3.2" />
                    <circle cx="194" cy="77" r="5.5" fill="currentColor" fillOpacity="0.35" />
                    <path d="M225 50 H239" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
                </svg>
            )}
        </div>
    );
}
