// How To do / Due cards look in a narrow timetable (Settings → Appearance). A per-machine UI preference in localStorage;
// the timetable puts `cards-<style>` on its container and styles.css does the rest (only below its narrow width).
import { useSyncExternalStore } from 'react';

export type CardStyle = 'stacked' | 'title';

export const CARD_STYLES: { id: CardStyle; name: string; description: string }[] = [
  { id: 'stacked', name: 'Stacked', description: 'Subject, title, due date and steps, one below the other.' },
  { id: 'title', name: 'Title only', description: 'Just the title and the steps; the colour bar shows the subject.' },
];

const PREF_KEY = 'compactCards';
const listeners = new Set<() => void>();

export function parseCardStyle(value: string | null): CardStyle {
  return value === 'title' ? 'title' : 'stacked';
}

export function cardStyle(): CardStyle {
  try {
    return parseCardStyle(localStorage.getItem(PREF_KEY));
  } catch {
    return 'stacked';
  }
}

export function setCardStyle(style: CardStyle): void {
  try {
    localStorage.setItem(PREF_KEY, style);
  } catch {
    /* ignore */
  }
  for (const l of listeners) l();
}

export function useCardStyle(): CardStyle {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    cardStyle,
  );
}
