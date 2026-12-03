// The timetable's visible hours (Settings → Timetable). A per-machine UI preference in localStorage; a week whose
// lectures run outside them still grows to fit those (layout.ts).
import { useSyncExternalStore } from 'react';

/** Whole hours: the grid runs from `start`:00 to `end`:00, 0 ≤ start, start + MIN_HOURS ≤ end ≤ 24. */
export interface DayHours {
  start: number;
  end: number;
}

export const DEFAULT_HOURS: DayHours = { start: 7, end: 21 };
/** The shortest day the setting allows. */
export const MIN_HOURS = 4;

const PREF_KEY = 'timetableHours';
const listeners = new Set<() => void>();

function valid(h: DayHours): boolean {
  return Number.isInteger(h.start) && Number.isInteger(h.end) && h.start >= 0 && h.end <= 24 && h.end - h.start >= MIN_HOURS;
}

/** The stored value (JSON `{ start, end }`); anything missing or invalid means the default. */
export function parseHours(value: string | null): DayHours {
  if (!value) return DEFAULT_HOURS;
  try {
    const h = JSON.parse(value) as Partial<DayHours> | null;
    const hours = { start: Number(h?.start), end: Number(h?.end) };
    return valid(hours) ? hours : DEFAULT_HOURS;
  } catch {
    return DEFAULT_HOURS;
  }
}

/** Moves one end of the range to `hour` (rounded), keeping it within 0–24 and at least MIN_HOURS long. */
export function moveHandle(hours: DayHours, handle: 'start' | 'end', hour: number): DayHours {
  const h = Math.round(hour);
  return handle === 'start'
    ? { start: Math.max(0, Math.min(h, hours.end - MIN_HOURS)), end: hours.end }
    : { start: hours.start, end: Math.min(24, Math.max(h, hours.start + MIN_HOURS)) };
}

/** "07:00" */
export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

// One object per stored value, so useSyncExternalStore sees an unchanged setting as unchanged.
let cached: { raw: string | null; hours: DayHours } | null = null;

export function timetableHours(): DayHours {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(PREF_KEY);
  } catch {
    /* ignore */
  }
  if (!cached || cached.raw !== raw) cached = { raw, hours: parseHours(raw) };
  return cached.hours;
}

export function setTimetableHours(hours: DayHours): void {
  if (!valid(hours)) return;
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify({ start: hours.start, end: hours.end }));
  } catch {
    /* ignore */
  }
  for (const l of listeners) l();
}

export function useTimetableHours(): DayHours {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    timetableHours,
  );
}
