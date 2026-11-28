import { useEffect } from 'react';
import { create } from 'zustand';

/*
 * Light or dark, for both views. Dark swaps the colour variables in index.css, so every
 * part and tile follows; canvases read the same variables when they draw.
 */

const KEY = 'modelcycle-theme';

export const useTheme = create<{ dark: boolean; toggle: () => void }>((set) => ({
  dark: localStorage.getItem(KEY) === 'dark',
  toggle: () => set((s) => ({ dark: !s.dark })),
}));

/** Puts the theme on the page and remembers it. */
export function useApplyTheme() {
  const dark = useTheme((s) => s.dark);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem(KEY, dark ? 'dark' : 'light');
  }, [dark]);
}

/** A colour variable as it stands now, for drawing on a canvas. */
export function cssColor(name: 'ink' | 'paper' | 'grid' | 'line' | 'wash' | 'muted') {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
}

