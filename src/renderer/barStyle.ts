// How the coloured subject bars on cards and rows are drawn (Settings → Appearance → Colour bars). A per-machine UI
// preference in localStorage, shown as `data-bars` on <html>; styles.css draws every `.with-bar` element's bar from it.
import { useSyncExternalStore } from 'react';

export type BarStyle = 'taper' | 'stripe' | 'edge';

export const BAR_STYLES: { id: BarStyle; name: string; description: string }[] = [
  { id: 'taper', name: 'Tapers smoothly', description: 'Runs round the corners and thins out to nothing.' },
  { id: 'stripe', name: 'Rounded stripe', description: 'A stripe inside the card, round at both ends.' },
  { id: 'edge', name: 'Full edge', description: 'Fills the rounded edge, straight on the inside.' },
];

export const DEFAULT_BAR_STYLE: BarStyle = 'taper';

const PREF_KEY = 'barStyle';
const listeners = new Set<() => void>();

export function parseBarStyle(value: string | null): BarStyle {
  return BAR_STYLES.some((s) => s.id === value) ? (value as BarStyle) : DEFAULT_BAR_STYLE;
}

export function barStyle(): BarStyle {
  try {
    return parseBarStyle(localStorage.getItem(PREF_KEY));
  } catch {
    return DEFAULT_BAR_STYLE;
  }
}

function showBarStyle(style: BarStyle): void {
  document.documentElement.dataset.bars = style;
}

/** Before the first render (main.tsx), so the first frame already has the right bars. */
export function applyInitialBarStyle(): void {
  showBarStyle(barStyle());
}

export function setBarStyle(style: BarStyle): void {
  try {
    localStorage.setItem(PREF_KEY, style);
  } catch {
    /* ignore */
  }
  showBarStyle(style);
  for (const l of listeners) l();
}

export function useBarStyle(): BarStyle {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    barStyle,
  );
}
