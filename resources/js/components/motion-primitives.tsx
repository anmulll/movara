import { cn } from '@/lib/utils';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { type ReactNode } from 'react';

/**
 * Kurva ease khas MOVARA (smooth deceleration, premium & tidak berlebihan).
 */
export const MOVARA_EASE = [0.22, 1, 0.36, 1] as const;

export const MOVARA_VIEWPORT = {
    once: true,
    amount: 0.16,
} as const;

export function FadeInUp({
    children,
    delay = 0,
    duration = 0.55,
    y = 20,
    className,
    inView = true,
}: {
    children: ReactNode;
    delay?: number;
    duration?: number;
    y?: number;
    className?: string;
    inView?: boolean;
}) {
    if (!inView) {
        return (
            <motion.div
                initial={{ opacity: 0, y }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration, delay, ease: MOVARA_EASE }}
                className={className}
            >
                {children}
            </motion.div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={MOVARA_VIEWPORT}
            transition={{ duration, delay, ease: MOVARA_EASE }}
            className={className}
        >
            {children}
        </motion.div>
    );
}

export function StaggerContainer({
    children,
    className,
    staggerDelay = 0.08,
    delayChildren = 0.05,
    inView = true,
}: {
    children: ReactNode;
    className?: string;
    staggerDelay?: number;
    delayChildren?: number;
    inView?: boolean;
}) {
    const variants = {
        hidden: {},
        visible: {
            transition: {
                staggerChildren: staggerDelay,
                delayChildren,
            },
        },
    };

    if (!inView) {
        return (
            <motion.div variants={variants} initial="hidden" animate="visible" className={className}>
                {children}
            </motion.div>
        );
    }

    return (
        <motion.div
            variants={variants}
            initial="hidden"
            whileInView="visible"
            viewport={MOVARA_VIEWPORT}
            className={className}
        >
            {children}
        </motion.div>
    );
}

export function StaggerItem({
    children,
    className,
    y = 18,
    ...props
}: HTMLMotionProps<'div'> & { y?: number }) {
    return (
        <motion.div
            variants={{
                hidden: { opacity: 0, y },
                visible: {
                    opacity: 1,
                    y: 0,
                    transition: { duration: 0.5, ease: MOVARA_EASE },
                },
            }}
            className={cn(className)}
            {...props}
        >
            {children}
        </motion.div>
    );
}
