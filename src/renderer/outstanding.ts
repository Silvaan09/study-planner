// What the Outstanding page's side panels show (pure, tested): the backlog per subject and the coming days' load.
import { addDays, type ISODate } from '../shared/dates';
import { breakOn, type Exercise, type LectureOccurrence, type OutstandingItem, type SemesterBreak, type Subject, type WeekData } from '../shared/types';

/** How many days "Plan it" shows, starting today. */
export const PLAN_DAYS = 7;

/**
 * An unsettled exercise that matters now: planned for today or earlier, or due within the next 7 days (the "open
 * exercises" tile counts these, overdue ones included).
 */
export function openNow(e: Exercise, today: ISODate): boolean {
  return (e.plannedDate !== null && e.plannedDate <= today) || (e.deadlineDate !== null && e.deadlineDate <= addDays(today, 7));
}

export interface SubjectBacklog {
  subject: Subject;
  /** Overdue exercises and tasks. */
  overdue: number;
  /** Open now (see openNow) but not overdue. */
  open: number;
  /** Lecture occurrences to catch up on. */
  lectures: number;
  total: number;
}

/**
 * One row per subject with something in its backlog, the most first (ties keep the subjects' order, so the personal
 * subject comes last). The three numbers add up to the page's tiles.
 */
export function subjectBacklog(items: OutstandingItem[], subjects: Subject[], today: ISODate): SubjectBacklog[] {
  const rows = new Map(subjects.map((subject) => [subject.id, { subject, overdue: 0, open: 0, lectures: 0, total: 0 }]));
  for (const item of items) {
    const row = rows.get(item.kind === 'lecture' ? item.occurrence.subjectId : item.exercise.subjectId);
    if (!row) continue;
    if (item.kind === 'lecture') row.lectures++;
    else if (item.overdue) row.overdue++;
    else if (openNow(item.exercise, today)) row.open++;
  }
  const list = [...rows.values()];
  for (const r of list) r.total = r.overdue + r.open + r.lectures;
  return list.filter((r) => r.total > 0).sort((a, b) => b.total - a.total || list.indexOf(a) - list.indexOf(b));
}

export interface PlanDay {
  date: ISODate;
  lectures: LectureOccurrence[];
  /** Exercises and tasks with a session that day. */
  sessions: Exercise[];
  /** Deadlines that day still to hand in. */
  due: Exercise[];
  /** The break the day falls in (no lectures then). */
  break: SemesterBreak | undefined;
}

/** Today and the following days (PLAN_DAYS), from the weeks covering them. */
export function planDays(weeks: WeekData[], today: ISODate, count = PLAN_DAYS): PlanDay[] {
  const exercises = new Map<number, Exercise>();
  for (const w of weeks) for (const e of w.exercises) exercises.set(e.id, e);
  const lectures = weeks.flatMap((w) => w.lectures);
  const breaks = weeks.flatMap((w) => w.breaks);
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i);
    return {
      date,
      lectures: lectures.filter((l) => l.date === date).sort((a, b) => a.startTime.localeCompare(b.startTime)),
      sessions: [...exercises.values()].filter((e) => e.plannedDates.includes(date)),
      due: [...exercises.values()].filter((e) => e.deadlineDate === date && !e.handedIn),
      break: breakOn(breaks, date),
    };
  });
}

/** "2 lectures · 3 to do · 1 due", or "Free". */
export function planDaySummary(day: PlanDay): string {
  const n = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
  const parts = [
    day.lectures.length > 0 && n(day.lectures.length, 'lecture'),
    day.sessions.length > 0 && `${day.sessions.length} to do`,
    day.due.length > 0 && `${day.due.length} due`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Free';
}

/** Can be dragged onto a day to plan a session: anything not yet done (done ones only need handing in). */
export function plannable(e: Exercise): boolean {
  return e.status !== 'completed';
}
