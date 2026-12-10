import { describe, expect, it } from 'vitest';
import { listedExercises, openNow, outstandingCounts, overdueLook, planDays, planDaySummary, plannable, subjectBacklog } from '../src/renderer/outstanding';
import type { Exercise, LectureOccurrence, OutstandingItem, SemesterBreak, Subject, WeekData } from '../src/shared/types';

const subject = (id: number, name: string, personal = false) => ({ id, name, personal, color: '#888', semesterId: 1 }) as Subject;
const exercise = (id: number, subjectId: number, plannedDates: string[], deadlineDate: string | null, extra: Partial<Exercise> = {}) =>
  ({ id, subjectId, title: `E${id}`, plannedDates, plannedDate: plannedDates[0] ?? null, deadlineDate, status: 'not_started', handedIn: false, ...extra }) as Exercise;
const lecture = (lectureId: number, subjectId: number, date: string, startTime = '10:15') => ({ lectureId, subjectId, date, startTime, title: `L${lectureId}` }) as LectureOccurrence;
const TODAY = '2026-09-29';
/** A row of an exercise: its first planned day's session, or (deadline only) its deadline. */
const row = (e: Exercise, overdue = false, session: string | null = e.plannedDates[0] ?? null): Extract<OutstandingItem, { kind: 'exercise' }> => ({
  kind: 'exercise',
  date: session ?? e.deadlineDate!,
  exercise: e,
  session,
  overdue,
});

describe('Outstanding side panels', () => {
  it('counts exercises open now like the tile: planned up to today or due within 7 days', () => {
    expect(openNow(exercise(1, 1, ['2026-09-29'], null), TODAY)).toBe(true);
    expect(openNow(exercise(1, 1, ['2026-10-10'], '2026-10-06'), TODAY)).toBe(true);
    expect(openNow(exercise(1, 1, ['2026-10-10'], '2026-10-07'), TODAY)).toBe(false);
    expect(openNow(exercise(1, 1, [], '2026-10-01'), TODAY)).toBe(true);
    // Finished: done without a deadline (still listed while sessions are open), or handed in.
    expect(openNow(exercise(1, 1, ['2026-09-29'], null, { status: 'completed' }), TODAY)).toBe(false);
    expect(openNow(exercise(1, 1, ['2026-09-29'], '2026-10-01', { status: 'completed' }), TODAY)).toBe(true);
    expect(openNow(exercise(1, 1, ['2026-09-29'], '2026-10-01', { status: 'completed', handedIn: true }), TODAY)).toBe(false);
  });

  it('counts an exercise with several open sessions once', () => {
    const multi = exercise(1, 2, ['2026-09-22', '2026-09-29', '2026-10-06'], '2026-09-25');
    const items: OutstandingItem[] = [
      { kind: 'lecture', date: '2026-09-16', occurrence: lecture(1, 2, '2026-09-16') },
      row(multi, true, '2026-09-22'),
      row(multi, true, '2026-10-06'),
      row(exercise(2, 2, ['2026-09-29'], '2026-09-30')),
      row(exercise(3, 1, ['2026-10-10', '2026-10-12'], '2026-10-14'), false, '2026-10-10'),
      row(exercise(3, 1, ['2026-10-10', '2026-10-12'], '2026-10-14'), false, '2026-10-12'),
    ];
    expect(listedExercises(items).map((i) => [i.exercise.id, i.session])).toEqual([
      [1, '2026-09-22'],
      [2, '2026-09-29'],
      [3, '2026-10-10'],
    ]);
    expect(outstandingCounts(items, TODAY)).toEqual({ overdue: 1, open: 2, lectures: 1, entries: 4 });
  });

  it('shows a late session of an overdue exercise in amber until its day has passed', () => {
    const e = exercise(1, 1, ['2026-09-22', '2026-09-28', '2026-09-29', '2026-10-02'], '2026-09-25');
    expect(overdueLook(row(e, true, '2026-09-22'), TODAY)).toBe('overdue');
    expect(overdueLook(row(e, true, '2026-09-28'), TODAY)).toBe('overdue');
    expect(overdueLook(row(e, true, '2026-09-29'), TODAY)).toBe('late');
    expect(overdueLook(row(e, true, '2026-10-02'), TODAY)).toBe('late');
    expect(overdueLook(row(e, true, null), TODAY)).toBe('overdue');
    expect(overdueLook(row(e, false, '2026-10-02'), TODAY)).toBe(null);
  });

  it('builds the backlog per subject, the most first, personal last on a tie', () => {
    const subjects = [subject(1, 'Chemistry'), subject(2, 'Physics'), subject(3, 'Maths'), subject(9, 'Personal', true)];
    const overdue = exercise(1, 2, ['2026-09-22', '2026-09-24'], '2026-09-23');
    const items: OutstandingItem[] = [
      { kind: 'lecture', date: '2026-09-16', occurrence: lecture(1, 2, '2026-09-16') },
      // Two open sessions: counted once.
      row(overdue, true, '2026-09-22'),
      row(overdue, true, '2026-09-24'),
      row(exercise(2, 2, ['2026-09-29'], '2026-09-30')),
      // Planned later and due in two weeks: not counted (not open yet).
      row(exercise(3, 1, ['2026-10-10'], '2026-10-14')),
      row(exercise(4, 9, ['2026-09-29'], null)),
      row(exercise(5, 3, ['2026-09-28'], null)),
    ];
    const rows = subjectBacklog(items, subjects, TODAY);
    expect(rows.map((r) => [r.subject.name, r.overdue, r.open, r.lectures, r.total])).toEqual([
      ['Physics', 1, 1, 1, 3],
      ['Maths', 0, 1, 0, 1],
      ['Personal', 0, 1, 0, 1],
    ]);
  });

  it('lists today and the next six days with their lectures, sessions, deadlines and breaks', () => {
    const autumn = { id: 1, semesterId: 1, name: 'Autumn break', startDate: '2026-10-03', endDate: '2026-10-04' } as SemesterBreak;
    const shared = exercise(7, 2, ['2026-09-29', '2026-10-05'], '2026-10-01');
    const weeks = [
      { lectures: [lecture(1, 1, '2026-09-29', '14:15'), lecture(2, 2, '2026-09-29', '08:15')], exercises: [shared, exercise(8, 1, [], '2026-10-01', { handedIn: true })], breaks: [autumn] },
      { lectures: [], exercises: [shared], breaks: [] },
    ] as unknown as WeekData[];
    const days = planDays(weeks, TODAY);
    expect(days.map((d) => d.date)).toEqual(['2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05']);
    expect(days[0].lectures.map((l) => l.startTime)).toEqual(['08:15', '14:15']);
    expect(days[0].sessions.map((e) => e.id)).toEqual([7]);
    expect(days[6].sessions.map((e) => e.id)).toEqual([7]);
    // Handed in: not "due" any more.
    expect(days[2].due.map((e) => e.id)).toEqual([7]);
    expect(days[4].break?.name).toBe('Autumn break');
    expect(planDaySummary(days[0])).toBe('2 lectures · 1 to do');
    expect(planDaySummary(days[2])).toBe('1 due');
    expect(planDaySummary(days[3])).toBe('Free');
  });

  it('lets only unfinished exercises be dragged onto a day', () => {
    expect(plannable(exercise(1, 1, ['2026-09-22'], '2026-09-23'))).toBe(true);
    expect(plannable(exercise(1, 1, ['2026-09-22'], '2026-09-23', { status: 'in_progress' }))).toBe(true);
    expect(plannable(exercise(1, 1, ['2026-09-22'], '2026-09-30', { status: 'completed' }))).toBe(false);
  });
});
