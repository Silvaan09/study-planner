// What the Outstanding page shows besides its rows (pure, tested): counts, how overdue rows look, the backlog per
// subject and the coming days' load.
import { addDays, type ISODate } from '../shared/dates';
import {
  breakOn,
  daysLate,
  exerciseSettled,
  type Exercise,
  type LectureOccurrence,
  type OutstandingItem,
  type SemesterBreak,
  type Subject,
  type WeekData,
} from '../shared/types';

/** How many days "Plan it" shows, starting today. */
export const PLAN_DAYS = 7;

/**
 * An unsettled exercise that matters now: planned for today or earlier, or due within the next 7 days (the "open
 * exercises" tile counts these, overdue ones included).
 */
export function openNow(e: Exercise, today: ISODate): boolean {
  if (exerciseSettled(e)) return false;
  return (e.plannedDate !== null && e.plannedDate <= today) || (e.deadlineDate !== null && e.deadlineDate <= addDays(today, 7));
}

type ExerciseItem = Extract<OutstandingItem, { kind: 'exercise' }>;

/** Each listed exercise once (it has a row per open session), with its first row. */
export function listedExercises(items: OutstandingItem[]): ExerciseItem[] {
  const seen = new Map<number, ExerciseItem>();
  for (const i of items) if (i.kind === 'exercise' && !seen.has(i.exercise.id)) seen.set(i.exercise.id, i);
  return [...seen.values()];
}

export interface OutstandingCounts {
  /** Overdue exercises and tasks. */
  overdue: number;
  /** Open now (see openNow), overdue ones included. */
  open: number;
  /** Lecture occurrences to catch up on. */
  lectures: number;
  /** Everything listed: lectures plus each exercise once (the sidebar badge). */
  entries: number;
}

/** The page's tiles and the sidebar badge: an exercise with several open sessions counts once. */
export function outstandingCounts(items: OutstandingItem[], today: ISODate): OutstandingCounts {
  const exercises = listedExercises(items);
  const lectures = items.filter((i) => i.kind === 'lecture').length;
  return {
    overdue: exercises.filter((i) => i.overdue).length,
    open: exercises.filter((i) => openNow(i.exercise, today)).length,
    lectures,
    entries: lectures + exercises.length,
  };
}

/**
 * How a row of an overdue exercise looks: red ('overdue'), or amber ('late') for a session planned after the deadline
 * to catch up, until its own day has passed (like its To do card in the timetable). null: not overdue.
 */
export function overdueLook(item: ExerciseItem, today: ISODate): 'overdue' | 'late' | null {
  if (!item.overdue) return null;
  return item.session !== null && daysLate(item.exercise, item.session) > 0 && item.session >= today ? 'late' : 'overdue';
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
 * subject comes last). Each exercise counts once; the three numbers add up to the page's tiles.
 */
export function subjectBacklog(items: OutstandingItem[], subjects: Subject[], today: ISODate): SubjectBacklog[] {
  const rows = new Map(subjects.map((subject) => [subject.id, { subject, overdue: 0, open: 0, lectures: 0, total: 0 }]));
  for (const item of [...items.filter((i) => i.kind === 'lecture'), ...listedExercises(items)]) {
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
