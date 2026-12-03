import { describe, expect, it } from 'vitest';
import { DEFAULT_HOURS, MIN_HOURS, hourLabel, moveHandle, parseHours } from '../src/renderer/timetableHours';
import { weekLayout } from '../src/renderer/views/timetable/layout';
import type { WeekData } from '../src/shared/types';

describe('timetable hours preference', () => {
  it('defaults to 07:00–21:00 for a missing or invalid value', () => {
    expect(DEFAULT_HOURS).toEqual({ start: 7, end: 21 });
    for (const raw of [null, '', 'x', '7-21', 'null', '{}', '{"start":7}', '{"start":7.5,"end":21}', '{"start":-1,"end":20}']) {
      expect(parseHours(raw)).toEqual(DEFAULT_HOURS);
    }
    expect(parseHours('{"start":8,"end":25}')).toEqual(DEFAULT_HOURS);
    // Shorter than the minimum, or reversed.
    expect(parseHours('{"start":10,"end":13}')).toEqual(DEFAULT_HOURS);
    expect(parseHours('{"start":20,"end":8}')).toEqual(DEFAULT_HOURS);
  });

  it('keeps a valid range', () => {
    expect(parseHours('{"start":8,"end":18}')).toEqual({ start: 8, end: 18 });
    expect(parseHours('{"start":0,"end":24}')).toEqual({ start: 0, end: 24 });
    expect(parseHours(`{"start":10,"end":${10 + MIN_HOURS}}`)).toEqual({ start: 10, end: 10 + MIN_HOURS });
  });

  it('moves one handle in whole hours, within 0–24 and at least the minimum apart', () => {
    const h = { start: 7, end: 21 };
    expect(moveHandle(h, 'start', 8.4)).toEqual({ start: 8, end: 21 });
    expect(moveHandle(h, 'start', 5.6)).toEqual({ start: 6, end: 21 });
    expect(moveHandle(h, 'start', -3)).toEqual({ start: 0, end: 21 });
    expect(moveHandle(h, 'start', 20)).toEqual({ start: 21 - MIN_HOURS, end: 21 });
    expect(moveHandle(h, 'end', 23)).toEqual({ start: 7, end: 23 });
    expect(moveHandle(h, 'end', 30)).toEqual({ start: 7, end: 24 });
    expect(moveHandle(h, 'end', 2)).toEqual({ start: 7, end: 7 + MIN_HOURS });
  });

  it('labels hours as HH:00', () => {
    expect(hourLabel(0)).toBe('00:00');
    expect(hourLabel(7)).toBe('07:00');
    expect(hourLabel(24)).toBe('24:00');
  });
});

describe('time grid hours', () => {
  const week = (times: [string, string][]) =>
    ({
      lectures: times.map(([startTime, endTime], i) => ({ lectureId: i + 1, date: '2026-09-28', startTime, endTime, completed: false })),
      exercises: [],
      exams: [],
    }) as unknown as WeekData;

  it('shows the set hours', () => {
    const L = weekLayout(week([]), '2026-09-28', { start: 9, end: 17 });
    expect([L.firstHour, L.lastHour]).toEqual([9, 17]);
    expect(L.hours).toEqual([9, 10, 11, 12, 13, 14, 15, 16]);
    expect([weekLayout(undefined, '2026-09-28').firstHour, weekLayout(undefined, '2026-09-28').lastHour]).toEqual([7, 21]);
  });

  it('still grows to fit lectures outside them', () => {
    const L = weekLayout(week([['08:15', '10:00'], ['16:00', '18:30']]), '2026-09-28', { start: 9, end: 17 });
    expect([L.firstHour, L.lastHour]).toEqual([8, 19]);
  });
});
