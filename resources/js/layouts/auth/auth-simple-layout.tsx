import { MOVARA_EASE } from '@/components/motion-primitives';
import { Link } from '@inertiajs/react';
import { motion } from 'framer-motion';
import { CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { type PropsWithChildren } from 'react';

interface AuthLayoutProps {
    name?: string;
    title?: string;
    description?: string;
}

export default function AuthSimpleLayout({ children, title, description }: PropsWithChildren<AuthLayoutProps>) {
    return (
        <div className="bg-background text-foreground grid min-h-svh lg:grid-cols-2">
            <div className="relative hidden flex-col justify-between overflow-hidden bg-neutral-950 p-10 text-neutral-50 lg:flex">
                <img
                    src="/images/movara/auth-backdrop.jpg"
                    alt="Armada MOVARA"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-neutral-950/85 via-neutral-950/55 to-neutral-950/95" />
                <div
                    className="pointer-events-none absolute inset-0 opacity-35"
                    style={{
                        backgroundImage:
                            'radial-gradient(65% 55% at 85% 15%, rgba(234,88,12,0.35), transparent 65%), radial-gradient(50% 50% at 15% 85%, rgba(124,58,237,0.3), transparent 60%)',
                    }}
                />
                <Link href="/" className="relative z-10 flex items-center gap-2.5 text-lg font-semibold tracking-tight">
                    <div className="relative flex size-8 shrink-0 items-center justify-center">
                        <span className="absolute top-[4px] left-[5px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                        <span className="absolute top-[4px] right-[5px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                    </div>
                    <span>MOVARA</span>
                </Link>

                <div className="relative z-10 max-w-md space-y-6">
                    <h2 className="text-3xl font-semibold tracking-tight leading-tight">
                        Satu Tempat untuk Kelola Armada, Pemesanan, Pembayaran &amp; Pemantauan.
                    </h2>
                    <p className="text-sm leading-relaxed text-neutral-400">
                        Masuk sesuai peran Anda — tampilan otomatis menyesuaikan untuk Pelanggan, Admin Cabang, Keuangan, Teknisi, Manager, Owner, dan Admin Sistem.
                    </p>
                    <div className="space-y-3 pt-2 text-xs text-neutral-300">
                        <div className="flex items-center gap-2.5">
                            <CheckCircle2 className="size-4 text-emerald-400" />
                            <span>Pemesanan langsung anti bentrok jadwal &amp; tarif otomatis</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <ShieldCheck className="size-4 text-emerald-400" />
                            <span>Pembayaran online terverifikasi &amp; pemeriksaan risiko transaksi</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <MapPin className="size-4 text-emerald-400" />
                            <span>Pantau lokasi GPS, batas wilayah &amp; jadwal servis kendaraan</span>
                        </div>
                    </div>
                </div>

                <div className="relative z-10 text-xs text-neutral-500">
                    MOVARA — Platform Rental Kendaraan Multi-Cabang
                </div>
            </div>

            <div className="flex flex-col items-center justify-center p-6 md:p-10">
                <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: MOVARA_EASE }}
                    className="w-full max-w-sm space-y-6"
                >
                    <div className="flex flex-col items-center gap-3 text-center lg:items-start lg:text-left">
                        <Link href="/" className="flex items-center gap-2 font-semibold lg:hidden">
                            <div className="relative flex size-7 shrink-0 items-center justify-center">
                                <span className="absolute top-[3px] left-[4px] h-5 w-3.5 rotate-45 rounded-xl border-2 border-current" />
                                <span className="absolute top-[3px] right-[4px] h-5 w-3.5 -rotate-45 rounded-xl border-2 border-current" />
                            </div>
                            <span>MOVARA</span>
                        </Link>
                        <div className="space-y-1">
                            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                            <p className="text-muted-foreground text-sm">{description}</p>
                        </div>
                    </div>

                    <div className="bg-card border-border rounded-2xl border p-6 shadow-xs">{children}</div>
                </motion.div>
            </div>
        </div>
    );
}
