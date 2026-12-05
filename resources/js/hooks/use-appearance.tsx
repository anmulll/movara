import { useEffect, useState } from 'react';

export type Appearance = 'light' | 'dark' | 'system';
export type ColorPreset = 'default' | 'tangerine' | 'soft-pop';

const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

const applyTheme = (appearance: Appearance) => {
    const isDark = appearance === 'dark' || (appearance === 'system' && prefersDark());

    document.documentElement.classList.toggle('dark', isDark);
};

const applyPreset = (preset: ColorPreset) => {
    document.documentElement.setAttribute('data-preset', preset);
};

const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

const handleSystemThemeChange = () => {
    const currentAppearance = localStorage.getItem('appearance') as Appearance;
    applyTheme(currentAppearance || 'system');
};

export function initializeTheme() {
    const savedAppearance = (localStorage.getItem('appearance') as Appearance) || 'system';
    const savedPreset = (localStorage.getItem('color-preset') as ColorPreset) || 'default';

    applyTheme(savedAppearance);
    applyPreset(savedPreset);

    // Add the event listener for system theme changes...
    mediaQuery.addEventListener('change', handleSystemThemeChange);
}

export function useAppearance() {
    const [appearance, setAppearance] = useState<Appearance>('system');
    const [preset, setPreset] = useState<ColorPreset>('default');

    const updateAppearance = (mode: Appearance) => {
        setAppearance(mode);
        localStorage.setItem('appearance', mode);
        applyTheme(mode);
    };

    const updatePreset = (nextPreset: ColorPreset) => {
        setPreset(nextPreset);
        localStorage.setItem('color-preset', nextPreset);
        applyPreset(nextPreset);
    };

    useEffect(() => {
        const savedAppearance = localStorage.getItem('appearance') as Appearance | null;
        const savedPreset = localStorage.getItem('color-preset') as ColorPreset | null;
        updateAppearance(savedAppearance || 'system');
        updatePreset(savedPreset || 'default');

        return () => mediaQuery.removeEventListener('change', handleSystemThemeChange);
    }, []);

    return { appearance, updateAppearance, preset, updatePreset };
}
