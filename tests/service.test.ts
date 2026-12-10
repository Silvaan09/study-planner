import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase } from '../src/main/db/database';
import { StudyService, UserError } from '../src/main/service';
import { daysLate, lateDates, type Semester, type Subject } from '../src/shared/types';
import { biggerCelebration, celebrationFor, computeStreak, exerciseWeeks, weekProgress, weekStatus } from '../src/shared/progress';

let dir: string;
let svc: StudyService;
let close: () => void;
let sem: Semester;
let math: Subject;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-test-'));
  const opened = openDatabase(dir);
  svc = new StudyService(opened.db);
  close = () => opened.db.close();
  // Monday 14 Sep 2026 .. Friday 18 Dec 2026
  sem = svc.createSemester({ name: 'Autumn 2026', startDate: '2026-09-14', endDate: '2026-12-18' });
  math = svc.createSubject({ semesterId: sem.id, name: 'Mathematics', color: '#3366ff' });
});

afterEach(() => {
  close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('semesters and subjects', () => {
  it('keeps same-named subjects in different semesters independent', () => {
    const spring = svc.createSemester({ name: 'Spring 2027', startDate: '2027-02-15', endDate: '2027-05-28' });
    const math2 = svc.createSubject({ semesterId: spring.id, name: 'Mathematics', color: '#3366ff' });
    svc.updateSubject(math2.id, { semesterId: spring.id, name: 'Mathematics II', color: '#ff0000' });
    expect(svc.listSubjects(sem.id)[0]).toMatchObject({ name: 'Mathematics', color: '#3366ff' });
    expect(svc.listSubjects(spring.id)[0]).toMatchObject({ name: 'Mathematics II', color: '#ff0000' });
  });

  it('rejects a semester that ends before it starts', () => {
    expect(() => svc.createSemester({ name: 'x', startDate: '2026-10-01', endDate: '2026-09-01' })).toThrow(UserError);
  });
});

describe('lectures', () => {
  it('recurs weekly inside the semester and tracks completion per occurrence', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'Linear Algebra', weekday: 1, startTime: '10:00', endTime: '12:00' });
    svc.setLectureCompleted(l.id, '2026-09-28', true);
    expect(svc.getWeek(sem.id, '2026-09-21').lectures[0]).toMatchObject({ date: '2026-09-21', completed: false });
    expect(svc.getWeek(sem.id, '2026-09-28').lectures[0]).toMatchObject({ date: '2026-09-28', completed: true });
    expect(svc.getWeek(sem.id, '2026-10-05').lectures[0].completed).toBe(false);
    // Outside the semester: no occurrence.
    expect(svc.getWeek(sem.id, '2026-09-07').lectures).toHaveLength(0);
    expect(svc.getWeek(sem.id, '2026-12-21').lectures).toHaveLength(0);
  });

  it('keeps completion when the lecture moves to another weekday', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    svc.setLectureCompleted(l.id, '2026-09-14', true);
    svc.updateLecture(l.id, { subjectId: math.id, title: 'LA', weekday: 3, startTime: '10:00', endTime: '12:00' });
    expect(svc.getWeek(sem.id, '2026-09-14').lectures[0]).toMatchObject({ date: '2026-09-16', completed: true });
  });

  it('deletes a single week, restores it with its state, and can remove it permanently', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    svc.setLectureCompleted(l.id, '2026-09-21', true);
    const del = svc.deleteLecture(l.id, 'this', '2026-09-21');
    expect(svc.getWeek(sem.id, '2026-09-21').lectures).toHaveLength(0);
    expect(svc.getWeek(sem.id, '2026-09-28').lectures).toHaveLength(1);
    svc.restoreTrash(del.trashId);
    expect(svc.getWeek(sem.id, '2026-09-21').lectures[0].completed).toBe(true);
    const del2 = svc.deleteLecture(l.id, 'this', '2026-09-21');
    svc.purgeTrash(del2.trashId);
    expect(svc.getWeek(sem.id, '2026-09-21').lectures).toHaveLength(0);
    expect(svc.getWeek(sem.id, '2026-09-28').lectures).toHaveLength(1);
    expect(svc.listTrash()).toHaveLength(0);
  });

  it('deletes this and following weeks only', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    svc.deleteLecture(l.id, 'future', '2026-11-02');
    expect(svc.getWeek(sem.id, '2026-10-26').lectures).toHaveLength(1);
    expect(svc.getWeek(sem.id, '2026-11-02').lectures).toHaveLength(0);
    expect(svc.getWeek(sem.id, '2026-12-14').lectures).toHaveLength(0);
  });

  it('lists past uncompleted lectures as outstanding', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    svc.setLectureCompleted(l.id, '2026-09-14', true);
    const out = svc.getOutstanding(sem.id, '2026-09-29');
    expect(out.items.map((i) => i.date)).toEqual(['2026-09-21', '2026-09-28']);
  });
});

describe('exercises', () => {
  it('allows a planned date after the deadline (a late session); the deadline still decides overdue', () => {
    const [late] = svc.createExercise({ subjectId: math.id, title: 'Late', description: '', plannedDates: ['2026-09-20'], deadlineDate: '2026-09-18' });
    expect(late).toMatchObject({ plannedDates: ['2026-09-20'], deadlineDate: '2026-09-18' });
    expect(daysLate(late, '2026-09-20')).toBe(2);
    expect(daysLate(late, '2026-09-18')).toBe(0);
    const [e] = svc.createExercise({ subjectId: math.id, title: 'PS', description: '', plannedDates: ['2026-09-15'], deadlineDate: '2026-09-18' });
    expect(svc.moveExercise(e.id, '2026-09-15', '2026-09-19').plannedDates).toEqual(['2026-09-19']);
    expect(lateDates(svc.getExercise(e.id))).toEqual(['2026-09-19']);
    // A session after the deadline doesn't stop it being overdue once the deadline has passed.
    const item = svc.getOutstanding(sem.id, '2026-09-19').items.find((i) => i.kind === 'exercise' && i.exercise.id === e.id);
    expect(item).toMatchObject({ overdue: true, date: '2026-09-19' });
    expect(daysLate({ deadlineDate: null }, '2026-12-01')).toBe(0);
  });

  it('generates numbered recurring occurrences', () => {
    const list = svc.createExercise({
      subjectId: math.id,
      title: 'Problem Set',
      description: '',
      plannedDates: ['2026-09-15'],
      deadlineDate: '2026-09-18',
      recurrence: { intervalWeeks: 2, count: 4, firstNumber: 1 },
    });
    expect(list.map((e) => e.title)).toEqual(['Problem Set 01', 'Problem Set 02', 'Problem Set 03', 'Problem Set 04']);
    expect(list.map((e) => e.deadlineDate)).toEqual(['2026-09-18', '2026-10-02', '2026-10-16', '2026-10-30']);
  });

  function series() {
    return svc.createExercise({
      subjectId: math.id,
      title: 'Problem Set',
      description: '',
      plannedDates: ['2026-09-15'],
      deadlineDate: '2026-09-18',
      recurrence: { intervalWeeks: 1, count: 4, firstNumber: 1 },
    });
  }

  it('edits one occurrence independently', () => {
    const list = series();
    svc.updateExercise({ id: list[2].id, scope: 'this', changes: { title: 'Problem Set 03 (bonus)', status: 'in_progress' } });
    const after = list.map((e) => svc.getExercise(e.id));
    expect(after.map((e) => e.title)).toEqual(['Problem Set 01', 'Problem Set 02', 'Problem Set 03 (bonus)', 'Problem Set 04']);
    expect(after.map((e) => e.status)).toEqual(['not_started', 'not_started', 'in_progress', 'not_started']);
    expect(after[2].overrides).toEqual(['title']);
  });

  it('asks before overwriting individual changes in a series edit', () => {
    const list = series();
    svc.updateExercise({ id: list[2].id, scope: 'this', changes: { deadlineDate: '2026-10-03' } });
    const res = svc.updateExercise({ id: list[0].id, scope: 'all', changes: { deadlineDate: '2026-09-17' } });
    expect(res).toEqual({ status: 'conflicts', conflicts: [{ id: list[2].id, title: 'Problem Set 03', fields: ['deadlineDate'] }] });
    // Nothing changed yet.
    expect(svc.getExercise(list[0].id).deadlineDate).toBe('2026-09-18');

    svc.updateExercise({ id: list[0].id, scope: 'all', changes: { deadlineDate: '2026-09-17' }, overridePolicy: 'keep' });
    expect(list.map((e) => svc.getExercise(e.id).deadlineDate)).toEqual(['2026-09-17', '2026-09-24', '2026-10-03', '2026-10-08']);
  });

  it('applies to this and future occurrences only', () => {
    const list = series();
    svc.updateExercise({ id: list[1].id, scope: 'future', changes: { title: 'Homework' } });
    expect(list.map((e) => svc.getExercise(e.id).title)).toEqual(['Problem Set 01', 'Homework 02', 'Homework 03', 'Homework 04']);
    const more = svc.extendSeries(list[0].seriesId!, 1);
    expect(more[0]).toMatchObject({ title: 'Homework 05', plannedDates: ['2026-10-13'], deadlineDate: '2026-10-16' });
  });

  describe('series without numbers', () => {
    function plain() {
      return svc.createExercise({
        subjectId: math.id,
        title: 'Summarize the lecture',
        description: '',
        plannedDates: ['2026-09-15'],
        deadlineDate: null,
        recurrence: { intervalWeeks: 1, count: 3, numbered: false },
      });
    }
    const titles = (list: { id: number }[]) => list.map((e) => svc.getExercise(e.id).title);

    it('gives every occurrence the same title, also later ones and after a rename', () => {
      const list = plain();
      expect(list.map((e) => e.title)).toEqual(Array(3).fill('Summarize the lecture'));
      expect(list.map((e) => e.plannedDates[0])).toEqual(['2026-09-15', '2026-09-22', '2026-09-29']);
      expect(svc.getSeries(list[0].seriesId!)).toMatchObject({ numbered: false, baseTitle: 'Summarize the lecture' });
      expect(svc.extendSeries(list[0].seriesId!, 1)[0]).toMatchObject({ title: 'Summarize the lecture', plannedDates: ['2026-10-06'] });
      svc.updateExercise({ id: list[1].id, scope: 'future', changes: { title: 'Recap' } });
      expect(titles(list)).toEqual(['Summarize the lecture', 'Recap', 'Recap']);
    });

    it('numbers by default', () => {
      const list = svc.createExercise({
        subjectId: math.id, title: 'PS', description: '', plannedDates: ['2026-09-15'], deadlineDate: null,
        recurrence: { intervalWeeks: 1, count: 2 },
      });
      expect(list.map((e) => e.title)).toEqual(['PS 01', 'PS 02']);
      expect(svc.getSeries(list[0].seriesId!).numbered).toBe(true);
    });

    it('switches numbering on and off for the whole series', () => {
      const list = plain();
      expect(svc.updateExercise({ id: list[1].id, scope: 'all', changes: { numbered: true } })).toEqual({ status: 'updated', count: 3 });
      expect(titles(list)).toEqual(['Summarize the lecture 01', 'Summarize the lecture 02', 'Summarize the lecture 03']);
      expect(svc.getSeries(list[0].seriesId!).numbered).toBe(true);
      expect(svc.extendSeries(list[0].seriesId!, 1)[0].title).toBe('Summarize the lecture 04');

      // Off again, together with a new title.
      svc.updateExercise({ id: list[0].id, scope: 'all', changes: { numbered: false, title: 'Recap' } });
      expect(titles(list)).toEqual(['Recap', 'Recap', 'Recap']);
      expect(svc.getSeries(list[0].seriesId!)).toMatchObject({ numbered: false, baseTitle: 'Recap' });
      // The same setting again changes nothing.
      expect(svc.updateExercise({ id: list[0].id, scope: 'all', changes: { numbered: false } })).toEqual({ status: 'updated', count: 4 });
      expect(titles(list)).toEqual(['Recap', 'Recap', 'Recap']);
    });

    it('asks before retitling an individually renamed occurrence', () => {
      const list = series();
      svc.updateExercise({ id: list[2].id, scope: 'this', changes: { title: 'Bonus sheet' } });
      const res = svc.updateExercise({ id: list[0].id, scope: 'all', changes: { numbered: false } });
      expect(res).toEqual({ status: 'conflicts', conflicts: [{ id: list[2].id, title: 'Bonus sheet', fields: ['title'] }] });
      expect(titles(list)).toEqual(['Problem Set 01', 'Problem Set 02', 'Bonus sheet', 'Problem Set 04']);
      expect(svc.getSeries(list[0].seriesId!).numbered).toBe(true);

      svc.updateExercise({ id: list[0].id, scope: 'all', changes: { numbered: false }, overridePolicy: 'keep' });
      expect(titles(list)).toEqual(['Problem Set', 'Problem Set', 'Bonus sheet', 'Problem Set']);
      svc.updateExercise({ id: list[0].id, scope: 'all', changes: { numbered: true }, overridePolicy: 'overwrite' });
      expect(titles(list)).toEqual(['Problem Set 01', 'Problem Set 02', 'Problem Set 03', 'Problem Set 04']);
    });

    it('only changes the numbering for the whole series', () => {
      const list = series();
      expect(() => svc.updateExercise({ id: list[1].id, scope: 'future', changes: { numbered: false } })).toThrow(/whole series/);
      expect(() => svc.updateExercise({ id: list[1].id, scope: 'this', changes: { numbered: false } })).toThrow(/whole series/);
      expect(titles(list)).toEqual(['Problem Set 01', 'Problem Set 02', 'Problem Set 03', 'Problem Set 04']);
    });
  });

  it('lets series edits put planned days after the deadline', () => {
    const list = series();
    svc.updateExercise({ id: list[3].id, scope: 'this', changes: { plannedDates: ['2026-10-09'] } });
    expect(svc.updateExercise({ id: list[0].id, scope: 'all', changes: { deadlineDate: '2026-09-15' }, overridePolicy: 'keep' }).status).toBe('updated');
    expect(svc.getExercise(list[0].id).deadlineDate).toBe('2026-09-15');
    const fourth = svc.getExercise(list[3].id);
    expect(fourth.plannedDates).toEqual(['2026-10-09']);
    expect(fourth.deadlineDate! < '2026-10-09').toBe(true);
    expect(lateDates(fourth)).toEqual(['2026-10-09']);
  });

  it('deletes and restores this-and-future occurrences', () => {
    const list = series();
    const del = svc.deleteExercise(list[2].id, 'future');
    expect(svc.getWeek(sem.id, '2026-09-28').exercises).toHaveLength(0);
    expect(svc.getWeek(sem.id, '2026-09-21').exercises).toHaveLength(1);
    svc.restoreTrash(del.trashId);
    expect(svc.getWeek(sem.id, '2026-09-28').exercises).toHaveLength(1);
  });

  it('deleting a series keeps occurrences trashed earlier as separate entries', () => {
    const list = series();
    const one = svc.deleteExercise(list[0].id, 'this');
    const all = svc.deleteExercise(list[1].id, 'all');
    expect(() => svc.restoreTrash(one.trashId)).toThrow(/Restore exercise series/);
    svc.restoreTrash(all.trashId);
    expect(svc.getWeek(sem.id, '2026-09-14').exercises).toHaveLength(0);
    svc.restoreTrash(one.trashId);
    expect(svc.getWeek(sem.id, '2026-09-14').exercises).toHaveLength(1);
  });

  it('subject overview lists the live exercises of each subject by deadline', () => {
    const list = series();
    const [solo] = svc.createExercise({ subjectId: math.id, title: 'Essay', description: '', plannedDates: ['2026-09-20'], deadlineDate: '2026-09-22' });
    svc.deleteExercise(list[3].id, 'this');
    const [o] = svc.subjectOverview(sem.id);
    expect(o.exercises.map((e) => e.id)).toEqual([list[0].id, solo.id, list[1].id, list[2].id]);
    expect(o.exerciseCount).toBe(3 + 1);
    expect(o.exercises[1]).toMatchObject({ seriesId: null, plannedDates: ['2026-09-20'] });
  });

  it('outstanding list excludes handed-in exercises and flags overdue ones', () => {
    const [a] = svc.createExercise({ subjectId: math.id, title: 'A', description: '', plannedDates: ['2026-09-15'], deadlineDate: '2026-09-18' });
    const [b] = svc.createExercise({ subjectId: math.id, title: 'B', description: '', plannedDates: ['2026-09-16'], deadlineDate: '2026-10-18' });
    const [c] = svc.createExercise({ subjectId: math.id, title: 'C', description: '', plannedDates: ['2026-09-17'], deadlineDate: '2026-10-18' });
    const [d] = svc.createExercise({ subjectId: math.id, title: 'D', description: '', plannedDates: ['2026-09-17'], deadlineDate: '2026-10-18' });
    svc.setExerciseStatus(b.id, 'in_progress');
    svc.setExerciseStatus(c.id, 'completed'); // done, but not handed in yet
    svc.setExerciseHandedIn(d.id, true);
    const out = svc.getOutstanding(sem.id, '2026-09-27');
    expect(out.items.map((i) => (i.kind === 'exercise' ? [i.exercise.id, i.overdue] : null))).toEqual([
      [a.id, true],
      [b.id, false],
      [c.id, false],
    ]);
  });
});

describe('handing in', () => {
  const create = (extra: object = {}) =>
    svc.createExercise({ subjectId: math.id, title: 'Sheet', description: '', plannedDates: ['2026-09-22'], deadlineDate: '2026-09-25', ...extra });

  it('keeps the work status and handing in apart', () => {
    const [e] = create();
    expect(e).toMatchObject({ status: 'not_started', handedIn: false });
    // Working through it on the planned day doesn't hand it in: still due, then overdue.
    svc.setExerciseStatus(e.id, 'completed');
    expect(svc.getExercise(e.id)).toMatchObject({ status: 'completed', handedIn: false });
    expect(svc.getToday(sem.id, '2026-09-23').dueSoon.map((x) => x.id)).toEqual([e.id]);
    expect(svc.getToday(sem.id, '2026-09-26').overdue.map((x) => x.id)).toEqual([e.id]);
    // ...but the planned day and its week count as done.
    expect(weekProgress(svc.getWeek(sem.id, '2026-09-21'))).toMatchObject({ exercises: 1, exercisesDone: 1 });

    svc.setExerciseHandedIn(e.id, true);
    expect(svc.getToday(sem.id, '2026-09-26').overdue).toEqual([]);
    // Taking it back keeps the work done; going back to a lower status clears the hand-in.
    svc.setExerciseHandedIn(e.id, false);
    expect(svc.getExercise(e.id)).toMatchObject({ status: 'completed', handedIn: false });
    svc.setExerciseHandedIn(e.id, true);
    svc.setExerciseStatus(e.id, 'completed');
    expect(svc.getExercise(e.id).handedIn).toBe(true);
    svc.setExerciseStatus(e.id, 'in_progress');
    expect(svc.getExercise(e.id)).toMatchObject({ status: 'in_progress', handedIn: false });
  });

  it('handing in marks the work done too', () => {
    const [e] = create();
    svc.setExerciseHandedIn(e.id, true);
    expect(svc.getExercise(e.id)).toMatchObject({ status: 'completed', handedIn: true });
    const [f] = create({ handedIn: true });
    expect(f).toMatchObject({ status: 'completed', handedIn: true });
  });

  it('edits hand-in and status of this occurrence only, keeping them consistent', () => {
    const list = create({ recurrence: { intervalWeeks: 1, count: 3, firstNumber: 1 }, handedIn: true });
    expect(list.map((x) => x.handedIn)).toEqual([true, false, false]);
    const [, second] = list;
    svc.updateExercise({ id: second.id, scope: 'all', changes: { handedIn: true, description: 'x' } });
    expect(svc.getExercise(second.id)).toMatchObject({ status: 'completed', handedIn: true });
    expect(svc.getExercise(list[2].id)).toMatchObject({ status: 'not_started', handedIn: false, description: 'x' });
    svc.updateExercise({ id: second.id, scope: 'this', changes: { status: 'in_progress' } });
    expect(svc.getExercise(second.id)).toMatchObject({ status: 'in_progress', handedIn: false });
    svc.updateExercise({ id: second.id, scope: 'this', changes: { status: 'completed', handedIn: false } });
    expect(svc.getExercise(second.id)).toMatchObject({ status: 'completed', handedIn: false });
    expect(svc.getExercise(second.id).overrides).toEqual([]);
    expect(() => svc.setExerciseHandedIn(second.id, 'yes' as never)).toThrow(UserError);
  });
});

describe('multiple planned dates', () => {
  it('shows an exercise on each planned day, also past the deadline', () => {
    const [x] = svc.createExercise({ subjectId: math.id, title: 'X', description: '', plannedDates: ['2026-09-15', '2026-09-19'], deadlineDate: '2026-09-18' });
    expect(lateDates(x)).toEqual(['2026-09-19']);
    svc.deleteExercise(x.id, 'this');
    const [e] = svc.createExercise({
      subjectId: math.id,
      title: 'Project',
      description: '',
      plannedDates: ['2026-09-24', '2026-09-17', '2026-09-17'],
      deadlineDate: '2026-09-25',
    });
    expect(e.plannedDates).toEqual(['2026-09-17', '2026-09-24']);
    expect(e.plannedDate).toBe('2026-09-17');
    expect(svc.getWeek(sem.id, '2026-09-14').exercises.map((x) => x.id)).toEqual([e.id]);
    expect(svc.getWeek(sem.id, '2026-09-21').exercises.map((x) => x.id)).toEqual([e.id]);
  });

  it('repeats the planned pattern in every occurrence: every Thursday, due every second Friday', () => {
    const list = svc.createExercise({
      subjectId: math.id,
      title: 'Sheet',
      description: '',
      plannedDates: ['2026-09-17', '2026-09-24'],
      deadlineDate: '2026-09-25',
      recurrence: { intervalWeeks: 2, count: 3, firstNumber: 1 },
    });
    expect(list.map((e) => e.plannedDates)).toEqual([
      ['2026-09-17', '2026-09-24'],
      ['2026-10-01', '2026-10-08'],
      ['2026-10-15', '2026-10-22'],
    ]);
    const more = svc.extendSeries(list[0].seriesId!, 1);
    expect(more[0].plannedDates).toEqual(['2026-10-29', '2026-11-05']);
  });

  it('moves a single planned date and merges duplicates', () => {
    const [e] = svc.createExercise({
      subjectId: math.id,
      title: 'P',
      description: '',
      plannedDates: ['2026-09-15', '2026-09-17'],
      deadlineDate: '2026-09-18',
    });
    expect(svc.moveExercise(e.id, '2026-09-17', '2026-09-16').plannedDates).toEqual(['2026-09-15', '2026-09-16']);
    expect(svc.moveExercise(e.id, '2026-09-16', '2026-09-15').plannedDates).toEqual(['2026-09-15']);
    expect(() => svc.moveExercise(e.id, '2026-09-17', '2026-09-16')).toThrow(/no longer exists/);
  });

  it('applies an edited planned pattern to the rest of the series', () => {
    const list = svc.createExercise({
      subjectId: math.id,
      title: 'PS',
      description: '',
      plannedDates: ['2026-09-15'],
      deadlineDate: '2026-09-18',
      recurrence: { intervalWeeks: 1, count: 3, firstNumber: 1 },
    });
    svc.updateExercise({ id: list[1].id, scope: 'future', changes: { plannedDates: ['2026-09-21', '2026-09-23'] } });
    expect(list.map((e) => svc.getExercise(e.id).plannedDates)).toEqual([
      ['2026-09-15'],
      ['2026-09-21', '2026-09-23'],
      ['2026-09-28', '2026-09-30'],
    ]);
  });

  it('migrating a v1 database keeps each exercise planned on its original date', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v1-'));
    const v1 = openDatabase(dir1, { migrations: [migrations[0]] });
    const t = '2026-01-01T00:00:00.000Z';
    v1.db.exec(`INSERT INTO semesters (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'S', '2026-09-14', '2026-12-18', '${t}', '${t}');
      INSERT INTO subjects (id, semester_id, name, color, created_at, updated_at) VALUES (1, 1, 'M', '#3366ff', '${t}', '${t}');
      INSERT INTO exercises (id, subject_id, title, planned_date, deadline_date, created_at, updated_at) VALUES (7, 1, 'Old', '2026-09-16', '2026-09-18', '${t}', '${t}');`);
    v1.db.close();
    const v2 = openDatabase(dir1);
    close = () => {
      v2.db.close();
      fs.rmSync(dir1, { recursive: true, force: true });
    };
    expect(v2.backupsCreated).toHaveLength(1);
    expect(new StudyService(v2.db).getExercise(7)).toMatchObject({ plannedDate: '2026-09-16', plannedDates: ['2026-09-16'] });
  });
});

describe('schema v3', () => {
  it('migrating a v2 database keeps exercises and gives them an empty checklist', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v2-'));
    const v2 = openDatabase(dir2, { migrations: migrations.slice(0, 2) });
    const t = '2026-01-01T00:00:00.000Z';
    v2.db.exec(`INSERT INTO semesters (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'S', '2026-09-14', '2026-12-18', '${t}', '${t}');
      INSERT INTO subjects (id, semester_id, name, color, created_at, updated_at) VALUES (1, 1, 'M', '#3366ff', '${t}', '${t}');
      INSERT INTO exercises (id, subject_id, title, planned_date, deadline_date, status, created_at, updated_at) VALUES (7, 1, 'Old', '2026-09-16', '2026-09-18', 'in_progress', '${t}', '${t}');
      INSERT INTO exercise_plan_dates (exercise_id, date) VALUES (7, '2026-09-16'), (7, '2026-09-17');`);
    v2.db.close();
    const v3 = openDatabase(dir2);
    close = () => {
      v3.db.close();
      fs.rmSync(dir2, { recursive: true, force: true });
    };
    expect(v3.schemaVersion).toBe(migrations.length);
    expect(v3.backupsCreated).toHaveLength(1);
    const s3 = new StudyService(v3.db);
    expect(s3.getExercise(7)).toMatchObject({ title: 'Old', status: 'in_progress', plannedDates: ['2026-09-16', '2026-09-17'], checklist: [] });
    expect(s3.subjectOverview(1)[0].exams).toEqual([]);
  });
});

describe('schema v4', () => {
  it('migrating a v3 database counts completed exercises as handed in', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir3 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v3-'));
    const v3 = openDatabase(dir3, { migrations: migrations.slice(0, 3) });
    const t = '2026-01-01T00:00:00.000Z';
    v3.db.exec(`INSERT INTO semesters (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'S', '2026-09-14', '2026-12-18', '${t}', '${t}');
      INSERT INTO subjects (id, semester_id, name, color, created_at, updated_at) VALUES (1, 1, 'M', '#3366ff', '${t}', '${t}');
      INSERT INTO exercises (id, subject_id, title, planned_date, deadline_date, status, created_at, updated_at) VALUES
        (7, 1, 'Done', '2026-09-16', '2026-09-18', 'completed', '${t}', '${t}'),
        (8, 1, 'Open', '2026-09-16', '2026-09-18', 'in_progress', '${t}', '${t}');
      INSERT INTO exercise_plan_dates (exercise_id, date) VALUES (7, '2026-09-16'), (8, '2026-09-16');
      INSERT INTO exercise_checklist_items (exercise_id, position, text, done) VALUES (7, 0, 'Step', 1);`);
    v3.db.close();
    const v4 = openDatabase(dir3);
    close = () => {
      v4.db.close();
      fs.rmSync(dir3, { recursive: true, force: true });
    };
    expect(v4.schemaVersion).toBe(migrations.length);
    expect(v4.backupsCreated).toHaveLength(1);
    const s4 = new StudyService(v4.db);
    expect(s4.getExercise(7)).toMatchObject({ title: 'Done', status: 'completed', handedIn: true, checklist: [{ text: 'Step', done: true }] });
    expect(s4.getExercise(8)).toMatchObject({ title: 'Open', status: 'in_progress', handedIn: false });
  });
});

describe('schema v5', () => {
  it('migrating a v4 database keeps every exercise with its plan dates, checklist, trash state and cascades', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir4 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v4-'));
    const v4 = openDatabase(dir4, { migrations: migrations.slice(0, 4) });
    const t = '2026-01-01T00:00:00.000Z';
    v4.db.exec(`INSERT INTO semesters (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'S', '2026-09-14', '2026-12-18', '${t}', '${t}');
      INSERT INTO subjects (id, semester_id, name, color, created_at, updated_at) VALUES (1, 1, 'M', '#3366ff', '${t}', '${t}');
      INSERT INTO exercise_series (id, subject_id, base_title, interval_weeks, next_number, created_at, updated_at) VALUES (3, 1, 'Set', 1, 2, '${t}', '${t}');
      INSERT INTO exercises (id, subject_id, series_id, sequence_number, title, planned_date, deadline_date, status, handed_in, overrides, created_at, updated_at) VALUES
        (7, 1, 3, 1, 'Set 01', '2026-09-16', '2026-09-18', 'completed', 1, '["title"]', '${t}', '${t}');
      INSERT INTO trash_batches (id, kind, label, detail, deleted_at) VALUES (5, 'exercise', 'Gone', '', '${t}');
      INSERT INTO exercises (id, subject_id, title, planned_date, deadline_date, status, created_at, updated_at, deleted_at, trash_batch_id) VALUES
        (8, 1, 'Gone', '2026-09-16', '2026-09-20', 'not_started', '${t}', '${t}', '${t}', 5);
      INSERT INTO exercise_plan_dates (exercise_id, date) VALUES (7, '2026-09-16'), (7, '2026-09-17'), (8, '2026-09-16');
      INSERT INTO exercise_checklist_items (exercise_id, position, text, done) VALUES (7, 0, 'Step', 1);`);
    v4.db.close();
    const v5 = openDatabase(dir4);
    close = () => {
      v5.db.close();
      fs.rmSync(dir4, { recursive: true, force: true });
    };
    expect(v5.schemaVersion).toBe(migrations.length);
    expect(v5.backupsCreated).toHaveLength(1);
    const s5 = new StudyService(v5.db);
    expect(s5.getExercise(7)).toMatchObject({
      title: 'Set 01',
      seriesId: 3,
      sequenceNumber: 1,
      plannedDates: ['2026-09-16', '2026-09-17'],
      deadlineDate: '2026-09-18',
      status: 'completed',
      handedIn: true,
      overrides: ['title'],
      checklist: [{ text: 'Step', done: true }],
    });
    expect(() => s5.getExercise(8)).toThrow(UserError);
    s5.restoreTrash(5);
    expect(s5.getExercise(8).deadlineDate).toBe('2026-09-20');
    // The deadline can now be removed, and the foreign keys to the rebuilt table still cascade.
    s5.updateExercise({ id: 8, scope: 'this', changes: { deadlineDate: null } });
    expect(s5.getExercise(8).deadlineDate).toBeNull();
    v5.db.exec('DELETE FROM exercises WHERE id = 7');
    expect(v5.db.prepare('SELECT count(*) AS n FROM exercise_plan_dates WHERE exercise_id = 7').get()).toEqual({ n: 0 });
    expect(v5.db.prepare('SELECT count(*) AS n FROM exercise_checklist_items WHERE exercise_id = 7').get()).toEqual({ n: 0 });
  });
});

describe('exercises without a deadline', () => {
  const create = (extra: object = {}) =>
    svc.createExercise({ subjectId: math.id, title: 'Reading', description: '', plannedDates: ['2026-09-22', '2026-09-24'], deadlineDate: null, ...extra });

  it('are planned but not due, done once the work is done and overdue after the last planned day', () => {
    const [e] = create();
    expect(e).toMatchObject({ deadlineDate: null, handedIn: false });
    // Shown on its planned days only.
    expect(svc.getWeek(sem.id, '2026-09-21').exercises.map((x) => x.id)).toEqual([e.id]);
    expect(svc.getToday(sem.id, '2026-09-21').dueSoon).toEqual([]);
    // Not overdue on its last planned day, overdue the day after.
    expect(svc.getToday(sem.id, '2026-09-24').overdue).toEqual([]);
    expect(svc.getToday(sem.id, '2026-09-25').overdue.map((x) => x.id)).toEqual([e.id]);
    const out = svc.getOutstanding(sem.id, '2026-09-25').items.find((i) => i.kind === 'exercise');
    expect(out).toMatchObject({ date: '2026-09-22', overdue: true });

    // Nothing to hand in: done is finished.
    expect(() => svc.setExerciseHandedIn(e.id, true)).toThrow(UserError);
    svc.setExerciseStatus(e.id, 'completed');
    expect(svc.getToday(sem.id, '2026-09-25').overdue).toEqual([]);
    expect(svc.getOutstanding(sem.id, '2026-09-25').items).toEqual([]);
  });

  it('adds, removes and moves deadlines, also before the planned days', () => {
    const [e] = create({ handedIn: true });
    expect(e).toMatchObject({ status: 'not_started', handedIn: false });
    // Planned days can move anywhere.
    svc.moveExercise(e.id, '2026-09-24', '2026-10-30');
    svc.updateExercise({ id: e.id, scope: 'this', changes: { deadlineDate: '2026-11-02' } });
    svc.updateExercise({ id: e.id, scope: 'this', changes: { deadlineDate: '2026-10-01' } });
    expect(lateDates(svc.getExercise(e.id))).toEqual(['2026-10-30']);
    svc.setExerciseHandedIn(e.id, true);
    // Removing the deadline clears the hand-in but keeps the work done.
    svc.updateExercise({ id: e.id, scope: 'this', changes: { deadlineDate: null } });
    expect(svc.getExercise(e.id)).toMatchObject({ deadlineDate: null, status: 'completed', handedIn: false });
  });

  it('works through series: creation, extension and adding or removing the deadline for the whole series', () => {
    const list = create({ plannedDates: ['2026-09-22'], recurrence: { intervalWeeks: 1, count: 3, firstNumber: 1 } });
    expect(list.map((x) => x.deadlineDate)).toEqual([null, null, null]);
    expect(svc.extendSeries(list[0].seriesId!, 1)[0]).toMatchObject({ plannedDates: ['2026-10-13'], deadlineDate: null });
    // Adding a deadline in the series puts it at the same place in every occurrence's cycle.
    svc.updateExercise({ id: list[1].id, scope: 'all', changes: { deadlineDate: '2026-10-02' } });
    const occ = () => svc.subjectOverview(sem.id)[0].exercises;
    expect(occ().map((x) => x.deadlineDate)).toEqual(['2026-09-25', '2026-10-02', '2026-10-09', '2026-10-16']);
    // Moving it shifts each occurrence; removing it removes it everywhere.
    svc.updateExercise({ id: list[0].id, scope: 'future', changes: { deadlineDate: '2026-09-26' } });
    expect(occ().map((x) => x.deadlineDate)).toEqual(['2026-09-26', '2026-10-03', '2026-10-10', '2026-10-17']);
    svc.updateExercise({ id: list[0].id, scope: 'all', changes: { deadlineDate: null } });
    expect(occ().map((x) => x.deadlineDate)).toEqual([null, null, null, null]);
  });
});

describe('moving deadlines (drag & drop in the "Due" row)', () => {
  it('moves the deadline of one occurrence only, also before a planned day', () => {
    const list = svc.createExercise({
      subjectId: math.id,
      title: 'Sheet',
      description: '',
      plannedDates: ['2026-09-22'],
      deadlineDate: '2026-09-25',
      recurrence: { intervalWeeks: 1, count: 2, firstNumber: 1 },
    });
    svc.updateExercise({ id: list[0].id, scope: 'this', changes: { deadlineDate: '2026-10-01' } });
    expect(svc.getExercise(list[0].id)).toMatchObject({ deadlineDate: '2026-10-01', overrides: ['deadlineDate'] });
    expect(svc.getExercise(list[1].id).deadlineDate).toBe('2026-10-02');
    // The deadline shows in the week it moved to.
    expect(svc.getWeek(sem.id, '2026-09-28').exercises.map((x) => x.id)).toEqual([list[0].id, list[1].id]);
    svc.updateExercise({ id: list[0].id, scope: 'this', changes: { deadlineDate: '2026-09-21' } });
    expect(daysLate(svc.getExercise(list[0].id), '2026-09-22')).toBe(1);
  });
});

describe('week progress and celebrations', () => {
  const W = '2026-09-21';
  const progress = () => weekProgress(svc.getWeek(sem.id, W));

  it('counts lectures and exercises planned in the week, not ones only due in it', () => {
    svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    svc.createExercise({ subjectId: math.id, title: 'Planned', description: '', plannedDates: ['2026-09-22'], deadlineDate: '2026-09-30' });
    svc.createExercise({ subjectId: math.id, title: 'Only due', description: '', plannedDates: ['2026-09-17'], deadlineDate: '2026-09-23' });
    expect(progress()).toEqual({ lectures: 1, lecturesDone: 0, exercises: 1, exercisesDone: 0, exercisesInProgress: 0 });
    expect(exerciseWeeks(['2026-09-17', '2026-09-18', '2026-09-24'])).toEqual(['2026-09-14', '2026-09-21']);
  });

  it('celebrates lectures, exercises and the whole week once each becomes complete', () => {
    const a = svc.createLecture({ subjectId: math.id, title: 'A', weekday: 1, startTime: '10:00', endTime: '12:00' });
    const b = svc.createLecture({ subjectId: math.id, title: 'B', weekday: 3, startTime: '10:00', endTime: '12:00' });
    const [e] = svc.createExercise({ subjectId: math.id, title: 'Sheet', description: '', plannedDates: ['2026-09-22'], deadlineDate: '2026-09-25' });
    const step = (change: () => void) => {
      const before = progress();
      change();
      return celebrationFor(before, progress());
    };
    expect(step(() => svc.setLectureCompleted(a.id, W, true))).toBeNull();
    expect(step(() => svc.setLectureCompleted(b.id, W, true))).toBe('lectures');
    expect(step(() => svc.setExerciseStatus(e.id, 'in_progress'))).toBeNull();
    expect(step(() => svc.setExerciseStatus(e.id, 'completed'))).toBe('everything');
    // Re-opening and completing again celebrates again; completing the lectures last also counts as everything.
    expect(step(() => svc.setLectureCompleted(b.id, W, false))).toBeNull();
    expect(step(() => svc.setLectureCompleted(b.id, W, true))).toBe('everything');
    expect(step(() => svc.setExerciseStatus(e.id, 'in_progress'))).toBeNull();
    svc.setLectureCompleted(a.id, W, false);
    expect(step(() => svc.setExerciseStatus(e.id, 'completed'))).toBe('exercises');
  });

  it('celebrates the whole week when the other category is empty', () => {
    const a = svc.createLecture({ subjectId: math.id, title: 'A', weekday: 1, startTime: '10:00', endTime: '12:00' });
    const before = progress();
    svc.setLectureCompleted(a.id, W, true);
    expect(celebrationFor(before, progress())).toBe('everything');
    // And the other way round: a week with exercises but no lectures.
    const empty = { lectures: 0, lecturesDone: 0, exercises: 0, exercisesDone: 0, exercisesInProgress: 0 };
    expect(celebrationFor({ ...empty, exercises: 2, exercisesDone: 1 }, { ...empty, exercises: 2, exercisesDone: 2 })).toBe('everything');
  });

  it('reports the state of every semester week for the week picker', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    const [e] = svc.createExercise({ subjectId: math.id, title: 'Sheet', description: '', plannedDates: ['2026-09-29'], deadlineDate: '2026-10-02' });
    svc.setLectureCompleted(l.id, '2026-09-14', true);
    svc.setExerciseStatus(e.id, 'in_progress');
    const weeks = svc.getSemesterProgress(sem.id);
    expect(weeks).toHaveLength(14);
    expect(weeks[0].weekStart).toBe('2026-09-14');
    const status = (w: string) => weekStatus(weeks.find((x) => x.weekStart === w)!);
    expect(status('2026-09-14')).toBe('completed');
    expect(status('2026-09-21')).toBe('not_started');
    expect(status('2026-09-28')).toBe('in_progress');
    svc.deleteLecture(l.id, 'all', '');
    expect(weekStatus(svc.getSemesterProgress(sem.id)[1])).toBeNull();
  });

  it('needs something to complete and prefers the bigger celebration', () => {
    const empty = { lectures: 0, lecturesDone: 0, exercises: 0, exercisesDone: 0, exercisesInProgress: 0 };
    expect(celebrationFor(empty, empty)).toBeNull();
    expect(biggerCelebration('lectures', 'everything')).toBe('everything');
    expect(biggerCelebration('everything', 'exercises')).toBe('everything');
    expect(biggerCelebration(null, 'lectures')).toBe('lectures');
  });
});

describe('exams', () => {
  const exam = (over: Partial<Parameters<StudyService['createExam']>[0]> = {}) =>
    svc.createExam({ subjectId: math.id, kind: 'midterm', title: '', date: '2026-11-04', startTime: '10:15', endTime: '12:00', location: 'HG F1', notes: '', ...over });

  it('creates, validates, lists by subject and shows in the week', () => {
    const e = exam();
    expect(e).toMatchObject({ kind: 'midterm', title: '', startTime: '10:15', endTime: '12:00', location: 'HG F1' });
    const noTime = exam({ kind: 'final', title: 'Final exam', date: '2027-01-20', startTime: null, endTime: null });
    expect(noTime.startTime).toBeNull();
    expect(() => exam({ startTime: '12:00', endTime: '10:00' })).toThrow(/end after it starts/);
    expect(() => exam({ startTime: null, endTime: '10:00' })).toThrow(/start time/);
    expect(() => exam({ kind: 'oral' as never })).toThrow(UserError);
    expect(svc.subjectOverview(sem.id)[0].exams.map((x) => x.id)).toEqual([e.id, noTime.id]);
    expect(svc.getWeek(sem.id, '2026-11-02').exams.map((x) => x.id)).toEqual([e.id]);
    expect(svc.getWeek(sem.id, '2026-11-09').exams).toHaveLength(0);
    expect(svc.updateExam(e.id, { ...e, title: 'Midterm 1', date: '2026-11-05' })).toMatchObject({ title: 'Midterm 1', date: '2026-11-05' });
  });

  it('goes to the trash on its own or with its subject', () => {
    const e = exam();
    const del = svc.deleteExam(e.id);
    expect(svc.listTrash()[0]).toMatchObject({ kind: 'exam', label: 'Midterm (Mathematics)', itemCount: 1 });
    expect(() => svc.getExam(e.id)).toThrow(/no longer exists/);
    svc.restoreTrash(del.trashId);
    const subj = svc.deleteSubject(math.id);
    expect(() => svc.getExam(e.id)).toThrow(UserError);
    svc.restoreTrash(subj.trashId);
    expect(svc.getExam(e.id).id).toBe(e.id);
    svc.purgeTrash(svc.deleteSubject(math.id).trashId);
    expect(svc.listTrash()).toHaveLength(0);
  });
});

describe('checklists', () => {
  const steps = (...texts: string[]) => texts.map((text) => ({ text, done: false }));
  const texts = (id: number) => svc.getExercise(id).checklist.map((c) => `${c.text}${c.done ? ' (done)' : ''}`);

  it('stores steps in order, ticks them and starts the exercise', () => {
    const [e] = svc.createExercise({
      subjectId: math.id, title: 'Lab Report', description: '', plannedDates: ['2026-09-15'], deadlineDate: '2026-09-18',
      checklist: steps('Measure', 'Plot', 'Write up'),
    });
    expect(e.checklist.map((c) => c.text)).toEqual(['Measure', 'Plot', 'Write up']);
    const after = svc.setChecklistItemDone(e.checklist[1].id, true);
    expect(after.status).toBe('in_progress');
    expect(texts(e.id)).toEqual(['Measure', 'Plot (done)', 'Write up']);
    expect(() =>
      svc.createExercise({ subjectId: math.id, title: 'X', description: '', plannedDates: ['2026-09-15'], deadlineDate: '2026-09-18', checklist: steps('  ') }),
    ).toThrow(/empty/);
  });

  it('copies steps through a series: new occurrences, series edits keep ticks, ticking is not an override', () => {
    const list = svc.createExercise({
      subjectId: math.id, title: 'Report', description: '', plannedDates: ['2026-09-15'], deadlineDate: '2026-09-18',
      checklist: [{ text: 'Draft', done: true }, { text: 'Submit', done: false }],
      recurrence: { intervalWeeks: 1, count: 3, firstNumber: 1 },
    });
    expect(list.map((e) => texts(e.id))).toEqual([['Draft (done)', 'Submit'], ['Draft', 'Submit'], ['Draft', 'Submit']]);
    // Ticking in the dialog (scope 'this') is progress, not an individual change.
    svc.updateExercise({ id: list[1].id, scope: 'this', changes: { checklist: [{ text: 'Draft', done: true }, { text: 'Submit', done: false }] } });
    expect(svc.getExercise(list[1].id).overrides).toEqual([]);
    // Adding a step to the whole series keeps each occurrence's ticks.
    svc.updateExercise({
      id: list[0].id,
      scope: 'all',
      changes: { checklist: [{ text: 'Draft', done: true }, { text: 'Review', done: false }, { text: 'Submit', done: true }] },
    });
    expect(list.map((e) => texts(e.id))).toEqual([
      ['Draft (done)', 'Review', 'Submit (done)'],
      ['Draft (done)', 'Review', 'Submit'],
      ['Draft', 'Review', 'Submit'],
    ]);
    expect(svc.extendSeries(list[0].seriesId!, 1)[0].checklist.map((c) => [c.text, c.done])).toEqual([
      ['Draft', false],
      ['Review', false],
      ['Submit', false],
    ]);
  });

  it('asks before replacing individually changed steps', () => {
    const list = svc.createExercise({
      subjectId: math.id, title: 'Report', description: '', plannedDates: ['2026-09-15'], deadlineDate: '2026-09-18',
      checklist: steps('A'), recurrence: { intervalWeeks: 1, count: 2, firstNumber: 1 },
    });
    svc.updateExercise({ id: list[1].id, scope: 'this', changes: { checklist: steps('A', 'Extra') } });
    expect(svc.getExercise(list[1].id).overrides).toEqual(['checklist']);
    const res = svc.updateExercise({ id: list[0].id, scope: 'all', changes: { checklist: steps('B') } });
    expect(res).toMatchObject({ status: 'conflicts', conflicts: [{ id: list[1].id, fields: ['checklist'] }] });
    svc.updateExercise({ id: list[0].id, scope: 'all', changes: { checklist: steps('B') }, overridePolicy: 'keep' });
    expect([texts(list[0].id), texts(list[1].id)]).toEqual([['B'], ['A', 'Extra']]);
  });
});

describe('today', () => {
  it('collects today, what is next, overdue, due soon and exams', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 2, startTime: '10:00', endTime: '12:00' });
    svc.createLecture({ subjectId: math.id, title: 'Analysis', weekday: 3, startTime: '08:00', endTime: '10:00' });
    const [late] = svc.createExercise({ subjectId: math.id, title: 'Late', description: '', plannedDates: ['2026-09-22'], deadlineDate: '2026-09-25' });
    const [now] = svc.createExercise({ subjectId: math.id, title: 'Now', description: '', plannedDates: ['2026-09-29'], deadlineDate: '2026-10-02' });
    svc.createExercise({ subjectId: math.id, title: 'Later', description: '', plannedDates: ['2026-10-10'], deadlineDate: '2026-10-20' });
    const ex = svc.createExam({ subjectId: math.id, kind: 'midterm', title: '', date: '2026-11-04', startTime: null, endTime: null, location: '', notes: '' });
    svc.createExam({ subjectId: math.id, kind: 'other', title: 'Past quiz', date: '2026-09-20', startTime: null, endTime: null, location: '', notes: '' });
    svc.setLectureCompleted(l.id, '2026-09-14', true);

    const d = svc.getToday(sem.id, '2026-09-29'); // a Tuesday
    expect(d.lectures.map((o) => o.title)).toEqual(['LA']);
    expect(d.upcomingLectures[0]).toMatchObject({ title: 'Analysis', date: '2026-09-30' });
    expect(d.planned.map((e) => e.id)).toEqual([now.id]);
    expect(d.overdue.map((e) => e.id)).toEqual([late.id]);
    expect(d.dueSoon.map((e) => e.id)).toEqual([now.id]);
    expect(d.exams.map((e) => e.id)).toEqual([ex.id]);
    // Missed: LA on 22 Sep, Analysis on 16 and 23 Sep.
    expect(d.missedLectures.map((o) => o.date)).toEqual(['2026-09-16', '2026-09-22', '2026-09-23']);
  });

  it('counts the streak of days with everything done', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    const w = svc.createLecture({ subjectId: math.id, title: 'An', weekday: 3, startTime: '10:00', endTime: '12:00' });
    for (const week of ['2026-09-14', '2026-09-21', '2026-09-28']) svc.setLectureCompleted(l.id, week, true);
    svc.setLectureCompleted(w.id, '2026-09-21', true);
    // Mon 14 done, Wed 16 missed, Mon 21 done, Wed 23 done, Mon 28 done; today Tue 29 has nothing.
    expect(svc.getToday(sem.id, '2026-09-29').streak).toEqual({ current: 3, best: 3, today: 'empty' });
    // Today (Wed 30) is still open: it doesn't break the streak.
    expect(svc.getToday(sem.id, '2026-09-30').streak).toEqual({ current: 3, best: 3, today: 'open' });
    svc.setLectureCompleted(w.id, '2026-09-28', true);
    expect(svc.getToday(sem.id, '2026-09-30').streak).toEqual({ current: 4, best: 4, today: 'done' });
    // An exercise planned on a day counts for that day: Mon 21 is no longer complete.
    svc.createExercise({ subjectId: math.id, title: 'PS', description: '', plannedDates: ['2026-09-21'], deadlineDate: '2026-10-02' });
    expect(svc.getToday(sem.id, '2026-09-29').streak).toEqual({ current: 2, best: 2, today: 'empty' });
  });

  it('keeps the streak while today is unfinished and only loses it for an unfinished earlier day', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    // Mon 21, Mon 28 done; nothing else before today (Wed 30).
    for (const week of ['2026-09-21', '2026-09-28']) svc.setLectureCompleted(l.id, week, true);
    const [a] = svc.createExercise({ subjectId: math.id, title: 'A', description: '', plannedDates: ['2026-09-30'], deadlineDate: '2026-10-02' });
    const [b] = svc.createExercise({ subjectId: math.id, title: 'B', description: '', plannedDates: ['2026-09-30'], deadlineDate: '2026-10-02' });
    // Nothing of today done yet, then part of it (one done, one in progress): the streak stays.
    expect(svc.getToday(sem.id, '2026-09-30').streak).toEqual({ current: 2, best: 2, today: 'open' });
    svc.setExerciseStatus(a.id, 'completed');
    svc.setExerciseStatus(b.id, 'in_progress');
    expect(svc.getToday(sem.id, '2026-09-30').streak).toEqual({ current: 2, best: 2, today: 'open' });
    // The next day, today's leftovers break it.
    expect(svc.getToday(sem.id, '2026-10-01').streak).toEqual({ current: 0, best: 2, today: 'empty' });
    // An unfinished exercise on an earlier day (Tue 29) breaks it right away.
    const [c] = svc.createExercise({ subjectId: math.id, title: 'C', description: '', plannedDates: ['2026-09-29'], deadlineDate: '2026-10-02' });
    expect(svc.getToday(sem.id, '2026-09-30').streak).toEqual({ current: 0, best: 2, today: 'open' });
    // Finishing everything repairs both days.
    svc.setExerciseStatus(c.id, 'completed');
    svc.setExerciseStatus(b.id, 'completed');
    expect(svc.getToday(sem.id, '2026-09-30').streak).toEqual({ current: 4, best: 4, today: 'done' });
  });

  it('computeStreak skips empty days and keeps the best run', () => {
    const days = new Map([
      ['2026-09-01', { total: 2, done: 2 }],
      ['2026-09-02', { total: 1, done: 1 }],
      ['2026-09-04', { total: 1, done: 0 }],
      ['2026-09-05', { total: 3, done: 3 }],
    ]);
    expect(computeStreak(days, '2026-09-01', '2026-09-06')).toEqual({ current: 1, best: 2, today: 'empty' });
  });
});

describe('trash', () => {
  it('restores a subject with all its data and relationships', () => {
    const l = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 2, startTime: '08:15', endTime: '10:00' });
    svc.setLectureCompleted(l.id, '2026-09-14', true);
    svc.createExercise({ subjectId: math.id, title: 'PS', description: 'notes', plannedDates: ['2026-09-15'], deadlineDate: '2026-09-18' });
    const del = svc.deleteSubject(math.id);
    expect(svc.listSubjects(sem.id).map((s) => s.name)).toEqual(['Personal']);
    expect(svc.getWeek(sem.id, '2026-09-14').lectures).toHaveLength(0);
    expect(svc.getWeek(sem.id, '2026-09-14').exercises).toHaveLength(0);
    svc.restoreTrash(del.trashId);
    const w = svc.getWeek(sem.id, '2026-09-14');
    expect(w.lectures[0].completed).toBe(true);
    expect(w.exercises[0]).toMatchObject({ title: 'PS', description: 'notes' });
  });

  it('does not touch unrelated items', () => {
    const phys = svc.createSubject({ semesterId: sem.id, name: 'Physics', color: '#00aa00' });
    svc.createLecture({ subjectId: phys.id, title: 'Mechanics', weekday: 1, startTime: '08:00', endTime: '10:00' });
    const del = svc.deleteSubject(math.id);
    svc.purgeTrash(del.trashId);
    expect(svc.listSubjects(sem.id).map((s) => s.name)).toEqual(['Physics', 'Personal']);
    expect(svc.getWeek(sem.id, '2026-09-14').lectures).toHaveLength(1);
  });

  it('purging a semester removes trash entries of its children', () => {
    const del1 = svc.deleteSubject(math.id);
    const del2 = svc.deleteSemester(sem.id);
    expect(svc.listTrash().map((t) => t.id).sort()).toEqual([del1.trashId, del2.trashId].sort());
    svc.purgeTrash(del2.trashId);
    expect(svc.listTrash()).toHaveLength(0);
  });
});

describe('persistence and migrations', () => {
  it('reopens the same database file with all data', () => {
    svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    close();
    const reopened = openDatabase(dir);
    close = () => reopened.db.close();
    const s2 = new StudyService(reopened.db);
    expect(s2.listSemesters()).toHaveLength(1);
    expect(s2.getWeek(sem.id, '2026-09-14').lectures).toHaveLength(1);
    expect(reopened.backupsCreated).toHaveLength(0);
  });

  it('backs up and migrates an existing database, preserving data', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const v2 = [
      ...migrations,
      {
        version: migrations.length + 1,
        name: 'test: add column',
        up: (db: import('node:sqlite').DatabaseSync) => db.exec("ALTER TABLE subjects ADD COLUMN teacher TEXT NOT NULL DEFAULT ''"),
      },
    ];
    const reopened = openDatabase(dir, { migrations: v2 });
    close = () => reopened.db.close();
    expect(reopened.schemaVersion).toBe(migrations.length + 1);
    expect(reopened.backupsCreated).toHaveLength(1);
    expect(fs.existsSync(reopened.backupsCreated[0])).toBe(true);
    expect(new StudyService(reopened.db).listSubjects(sem.id)[0].name).toBe('Mathematics');
  });

  it('refuses to open a database from a newer app version', () => {
    close();
    const opened = openDatabase(dir);
    opened.db.exec('PRAGMA user_version = 999');
    opened.db.close();
    expect(() => openDatabase(dir)).toThrow(/newer version/);
    close = () => {};
  });

  it('rolls back a failing migration and leaves the data intact', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const bad = [
      ...migrations,
      {
        version: migrations.length + 1,
        name: 'broken',
        up: (db: import('node:sqlite').DatabaseSync) => {
          db.exec('DELETE FROM subjects');
          throw new Error('boom');
        },
      },
    ];
    expect(() => openDatabase(dir, { migrations: bad })).toThrow('boom');
    const reopened = openDatabase(dir);
    close = () => reopened.db.close();
    expect(reopened.schemaVersion).toBe(migrations.length);
    expect(new StudyService(reopened.db).listSubjects(sem.id).map((s) => s.name)).toEqual(['Mathematics', 'Personal']);
  });
});

describe('sessions (progress per planned day)', () => {
  const create = (plannedDates: string[], extra: object = {}) =>
    svc.createExercise({ subjectId: math.id, title: 'Project', description: '', plannedDates, deadlineDate: '2026-10-02', ...extra })[0];
  const states = (id: number) => svc.getExercise(id).sessions.map((s) => s.status);

  it('checks off one session at a time; the exercise is done once every session is', () => {
    const e = create(['2026-09-15', '2026-09-22', '2026-09-29']);
    expect(e.sessions).toEqual([
      { date: '2026-09-15', status: 'not_started' },
      { date: '2026-09-22', status: 'not_started' },
      { date: '2026-09-29', status: 'not_started' },
    ]);
    expect(svc.setSessionStatus(e.id, '2026-09-22', 'completed')).toMatchObject({ status: 'in_progress' });
    expect(states(e.id)).toEqual(['not_started', 'completed', 'not_started']);
    svc.setSessionStatus(e.id, '2026-09-15', 'completed');
    expect(svc.setSessionStatus(e.id, '2026-09-29', 'completed').status).toBe('completed');
    // Handed in, then one session reopened: the work isn't done any more, so it isn't handed in either.
    svc.setExerciseHandedIn(e.id, true);
    expect(svc.setSessionStatus(e.id, '2026-09-29', 'in_progress')).toMatchObject({ status: 'in_progress', handedIn: false });
    // Back to nothing started.
    for (const d of ['2026-09-15', '2026-09-22', '2026-09-29']) svc.setSessionStatus(e.id, d, 'not_started');
    expect(svc.getExercise(e.id).status).toBe('not_started');
    expect(() => svc.setSessionStatus(e.id, '2026-09-16', 'completed')).toThrow(/no longer exists/);
  });

  it('sets the whole exercise: done and not started apply to every session, in progress leaves them alone', () => {
    const e = create(['2026-09-15', '2026-09-22', '2026-09-29']);
    const ex = () => svc.getExercise(e.id);
    // Started as a whole: no day is worked on yet.
    svc.setExerciseStatus(e.id, 'in_progress');
    expect([ex().status, states(e.id)]).toEqual(['in_progress', ['not_started', 'not_started', 'not_started']]);
    svc.setSessionStatus(e.id, '2026-09-22', 'completed');
    svc.setExerciseStatus(e.id, 'in_progress');
    expect(states(e.id)).toEqual(['not_started', 'completed', 'not_started']);
    svc.setExerciseStatus(e.id, 'completed');
    expect(states(e.id)).toEqual(['completed', 'completed', 'completed']);
    // Reopening by hand keeps the sessions: they were worked on, the exercise just isn't finished.
    svc.setExerciseStatus(e.id, 'in_progress');
    expect([ex().status, states(e.id)]).toEqual(['in_progress', ['completed', 'completed', 'completed']]);
    svc.setExerciseHandedIn(e.id, true);
    expect(ex()).toMatchObject({ status: 'completed', handedIn: true });
    svc.setExerciseStatus(e.id, 'not_started');
    expect(ex()).toMatchObject({ status: 'not_started', handedIn: false });
    expect(states(e.id)).toEqual(['not_started', 'not_started', 'not_started']);
    // Through the editor.
    svc.updateExercise({ id: e.id, scope: 'this', changes: { status: 'completed', handedIn: true } });
    expect(states(e.id)).toEqual(['completed', 'completed', 'completed']);
    // A single planned day is the exercise itself: its session always has the exercise's status.
    const [one] = svc.createExercise({ subjectId: math.id, title: 'One', description: '', plannedDates: ['2026-09-15'], deadlineDate: null, status: 'in_progress' });
    expect(one.sessions).toEqual([{ date: '2026-09-15', status: 'in_progress' }]);
    svc.setExerciseStatus(one.id, 'not_started');
    svc.setExerciseStatus(one.id, 'in_progress');
    expect(states(one.id)).toEqual(['in_progress']);
  });

  it('finishing one session leaves the others not started; the exercise is in progress until the last one', () => {
    const e = create(['2026-09-15', '2026-09-22']);
    svc.setSessionStatus(e.id, '2026-09-15', 'completed');
    expect(svc.getExercise(e.id)).toMatchObject({ status: 'in_progress', sessions: [{ status: 'completed' }, { status: 'not_started' }] });
    // The deadline card says "ready to hand in" only once the exercise is done.
    expect(svc.setSessionStatus(e.id, '2026-09-22', 'completed').status).toBe('completed');
  });

  it('is done once every checklist step is ticked, and stays done while sessions are checked off', () => {
    const [e] = svc.createExercise({
      subjectId: math.id, title: 'Report', description: '', plannedDates: ['2026-09-15', '2026-09-22', '2026-09-29'], deadlineDate: '2026-10-02',
      checklist: [{ text: 'Measure', done: false }, { text: 'Write', done: false }],
    });
    const [a, b] = e.checklist;
    expect(svc.setChecklistItemDone(a.id, true)).toMatchObject({ status: 'in_progress', sessions: [{ status: 'not_started' }, { status: 'not_started' }, { status: 'not_started' }] });
    expect(svc.setChecklistItemDone(b.id, true).status).toBe('completed');
    // Done through its steps: clicking through a session's statuses keeps it done, and the other sessions stay open.
    expect(svc.setSessionStatus(e.id, '2026-09-15', 'in_progress').status).toBe('completed');
    expect(svc.setSessionStatus(e.id, '2026-09-15', 'completed').status).toBe('completed');
    expect(svc.setSessionStatus(e.id, '2026-09-15', 'not_started').status).toBe('completed');
    expect(states(e.id)).toEqual(['not_started', 'not_started', 'not_started']);
    // Done some other way (here by hand, one step open): reopening a session makes it in progress again.
    expect(svc.setChecklistItemDone(b.id, false).status).toBe('in_progress');
    svc.setExerciseStatus(e.id, 'completed');
    expect(svc.setSessionStatus(e.id, '2026-09-29', 'not_started').status).toBe('in_progress');
    expect(svc.setSessionStatus(e.id, '2026-09-22', 'not_started').status).toBe('in_progress');
    expect(states(e.id)).toEqual(['completed', 'not_started', 'not_started']);
    // Unticking a step reopens it, unless every session is done.
    svc.setChecklistItemDone(b.id, false);
    expect(svc.setChecklistItemDone(b.id, true).status).toBe('completed');
    expect(svc.setChecklistItemDone(b.id, false).status).toBe('in_progress');
    for (const d of ['2026-09-22', '2026-09-29']) svc.setSessionStatus(e.id, d, 'completed');
    expect(svc.getExercise(e.id).status).toBe('completed');
    expect(svc.setChecklistItemDone(a.id, false).status).toBe('completed');
    // Ticking every step in the editor finishes it too.
    const [f] = svc.createExercise({
      subjectId: math.id, title: 'F', description: '', plannedDates: ['2026-09-15', '2026-09-16'], deadlineDate: null,
      checklist: [{ text: 'Step', done: false }],
    });
    svc.updateExercise({ id: f.id, scope: 'this', changes: { checklist: [{ text: 'Step', done: true }] } });
    expect(svc.getExercise(f.id).status).toBe('completed');
  });

  it('lists every open session in Outstanding under its day, then the exercise under its deadline until handed in', () => {
    const rows = (id: number, today = '2026-09-23') =>
      svc.getOutstanding(sem.id, today).items.flatMap((i) => (i.kind === 'exercise' && i.exercise.id === id ? [[i.date, i.session, i.overdue]] : []));
    const e = create(['2026-09-15', '2026-09-22', '2026-09-29'], { checklist: [{ text: 'Plan', done: false }, { text: 'Write', done: false }] });
    expect(rows(e.id)).toEqual([
      ['2026-09-15', '2026-09-15', false],
      ['2026-09-22', '2026-09-22', false],
      ['2026-09-29', '2026-09-29', false],
    ]);
    // A ticked session leaves the list (an earlier one too); a started one stays.
    svc.setSessionStatus(e.id, '2026-09-15', 'completed');
    svc.setSessionStatus(e.id, '2026-09-22', 'in_progress');
    expect(rows(e.id).map((r) => r[0])).toEqual(['2026-09-22', '2026-09-29']);
    // Done through its steps: the open sessions stay listed (the exercise as done) until they're ticked.
    for (const c of e.checklist) svc.setChecklistItemDone(c.id, true);
    expect(svc.getExercise(e.id)).toMatchObject({ status: 'completed', handedIn: false });
    expect(rows(e.id).map((r) => r[0])).toEqual(['2026-09-22', '2026-09-29']);
    svc.setSessionStatus(e.id, '2026-09-22', 'completed');
    expect(svc.setSessionStatus(e.id, '2026-09-29', 'completed').status).toBe('completed');
    // Every session ticked but not handed in: one row under the deadline, overdue once it has passed.
    expect(rows(e.id)).toEqual([['2026-10-02', null, false]]);
    expect(rows(e.id, '2026-10-03')).toEqual([['2026-10-02', null, true]]);
    svc.setExerciseHandedIn(e.id, true);
    expect(rows(e.id)).toEqual([]);

    // One planned day: ticking it off moves it from that day to the deadline; set done by hand, the same.
    const one = create(['2026-09-16']);
    expect(rows(one.id)).toEqual([['2026-09-16', '2026-09-16', false]]);
    svc.setSessionStatus(one.id, '2026-09-16', 'completed');
    expect(rows(one.id)).toEqual([['2026-10-02', null, false]]);
    const two = create(['2026-09-16', '2026-09-17']);
    svc.setExerciseStatus(two.id, 'completed');
    expect(rows(two.id)).toEqual([['2026-10-02', null, false]]);
    // Overdue: every row of it, also a session after the deadline (the view shows that one in amber until its day).
    const late = create(['2026-09-28', '2026-10-05']);
    expect(rows(late.id, '2026-10-03')).toEqual([
      ['2026-09-28', '2026-09-28', true],
      ['2026-10-05', '2026-10-05', true],
    ]);

    // Without a deadline: done through its steps, the open sessions stay listed (not overdue: it's finished) until ticked.
    const [reading] = svc.createExercise({
      subjectId: math.id, title: 'Reading', description: '', plannedDates: ['2026-09-16', '2026-09-17'], deadlineDate: null,
      checklist: [{ text: 'Chapter 1', done: false }],
    });
    svc.setChecklistItemDone(reading.checklist[0].id, true);
    expect(rows(reading.id)).toEqual([
      ['2026-09-16', '2026-09-16', false],
      ['2026-09-17', '2026-09-17', false],
    ]);
    svc.setSessionStatus(reading.id, '2026-09-16', 'completed');
    svc.setSessionStatus(reading.id, '2026-09-17', 'completed');
    expect(rows(reading.id)).toEqual([]);
  });

  it('keeps session progress when planned days change', () => {
    const e = create(['2026-09-15', '2026-09-22']);
    svc.setSessionStatus(e.id, '2026-09-15', 'completed');
    // Dragging a session keeps its progress; dropping it onto another session merges them.
    expect(svc.moveExercise(e.id, '2026-09-15', '2026-09-16').sessions).toEqual([
      { date: '2026-09-16', status: 'completed' },
      { date: '2026-09-22', status: 'not_started' },
    ]);
    expect(svc.moveExercise(e.id, '2026-09-16', '2026-09-22').sessions).toEqual([{ date: '2026-09-22', status: 'in_progress' }]);
    // The editor: kept days keep their progress, a replaced day takes over the removed one's, extra days start fresh.
    svc.updateExercise({ id: e.id, scope: 'this', changes: { plannedDates: ['2026-09-21', '2026-09-23', '2026-09-24'] } });
    expect(states(e.id)).toEqual(['in_progress', 'not_started', 'not_started']);
    // A day added to a finished exercise doesn't reopen it.
    svc.setExerciseHandedIn(e.id, true);
    svc.updateExercise({ id: e.id, scope: 'this', changes: { plannedDates: ['2026-09-21', '2026-09-23', '2026-09-24', '2026-09-25'] } });
    expect(svc.getExercise(e.id)).toMatchObject({ status: 'completed', handedIn: true });
  });

  it('series edits move each occurrence’s sessions with their progress', () => {
    const list = svc.createExercise({
      subjectId: math.id, title: 'PS', description: '', plannedDates: ['2026-09-15'], deadlineDate: '2026-09-18',
      recurrence: { intervalWeeks: 1, count: 3, firstNumber: 1 },
    });
    svc.setExerciseHandedIn(list[0].id, true);
    svc.setSessionStatus(list[1].id, '2026-09-22', 'in_progress');
    svc.updateExercise({ id: list[0].id, scope: 'all', changes: { plannedDates: ['2026-09-16'] } });
    expect(list.map((e) => svc.getExercise(e.id).sessions)).toEqual([
      [{ date: '2026-09-16', status: 'completed' }],
      [{ date: '2026-09-23', status: 'in_progress' }],
      [{ date: '2026-09-30', status: 'not_started' }],
    ]);
    expect(svc.getExercise(list[0].id).handedIn).toBe(true);
  });

  it('counts sessions for week progress, celebrations and the streak', () => {
    const e = create(['2026-09-15', '2026-09-17', '2026-09-22']);
    const week = (w: string) => weekProgress(svc.getWeek(sem.id, w));
    expect(week('2026-09-14')).toMatchObject({ exercises: 2, exercisesDone: 0 });
    const before = week('2026-09-14');
    svc.setSessionStatus(e.id, '2026-09-15', 'completed');
    svc.setSessionStatus(e.id, '2026-09-17', 'completed');
    // The first week is complete although the exercise isn't.
    expect(celebrationFor(before, week('2026-09-14'))).toBe('everything');
    expect(week('2026-09-21')).toMatchObject({ exercises: 1, exercisesDone: 0 });
    expect(svc.getExercise(e.id).status).toBe('in_progress');
    expect(svc.getToday(sem.id, '2026-09-18').streak).toEqual({ current: 2, best: 2, today: 'empty' });
  });
});

describe('personal tasks', () => {
  const personal = () => svc.listSubjects(sem.id).find((s) => s.personal)!;

  it('every semester has one personal subject, listed last, that holds tasks', () => {
    const zoo = svc.createSubject({ semesterId: sem.id, name: 'Zoology', color: '#00aa00' });
    expect(svc.listSubjects(sem.id).map((s) => [s.name, s.personal])).toEqual([
      ['Mathematics', false],
      ['Zoology', false],
      ['Personal', true],
    ]);
    const spring = svc.createSemester({ name: 'Spring 2027', startDate: '2027-02-15', endDate: '2027-05-28' });
    expect(svc.listSubjects(spring.id).filter((s) => s.personal)).toHaveLength(1);

    const [task] = svc.createExercise({ subjectId: personal().id, title: 'Renew passport', description: '', plannedDates: ['2026-09-16'], deadlineDate: null });
    expect(svc.getWeek(sem.id, '2026-09-14').exercises.map((e) => e.title)).toEqual(['Renew passport']);
    expect(svc.getToday(sem.id, '2026-09-16').planned.map((e) => e.id)).toEqual([task.id]);
    expect(svc.subjectOverview(sem.id).at(-1)).toMatchObject({ subject: { personal: true }, exerciseCount: 1 });
    // A task can become an exercise of a subject and back.
    svc.updateExercise({ id: task.id, scope: 'this', changes: { subjectId: zoo.id } });
    svc.updateExercise({ id: task.id, scope: 'this', changes: { subjectId: personal().id } });
    expect(svc.getExercise(task.id).subjectId).toBe(personal().id);
    // It can be renamed and recoloured.
    svc.updateSubject(personal().id, { semesterId: sem.id, name: 'Life', color: '#123456' });
    expect(personal()).toMatchObject({ name: 'Life', color: '#123456' });
  });

  it("can't be deleted and has no lectures or exams", () => {
    const p = personal();
    expect(() => svc.deleteSubject(p.id)).toThrow(/can't be deleted/);
    expect(() => svc.createLecture({ subjectId: p.id, title: 'X', weekday: 1, startTime: '10:00', endTime: '12:00' })).toThrow(/can't have lectures/);
    const l = svc.createLecture({ subjectId: math.id, title: 'X', weekday: 1, startTime: '10:00', endTime: '12:00' });
    expect(() => svc.updateLecture(l.id, { subjectId: p.id, title: 'X', weekday: 1, startTime: '10:00', endTime: '12:00' })).toThrow(/can't have lectures/);
    const exam = { kind: 'midterm' as const, title: '', date: '2026-11-04', startTime: null, endTime: null, location: '', notes: '' };
    expect(() => svc.createExam({ subjectId: p.id, ...exam })).toThrow(/can't have exams/);
    // It goes to the trash with its semester and comes back with it.
    svc.createExercise({ subjectId: p.id, title: 'Laundry', description: '', plannedDates: ['2026-09-16'], deadlineDate: null });
    const del = svc.deleteSemester(sem.id);
    expect(svc.listTrash()[0].detail).toBe('1 subject with all lectures, exercises and tasks');
    svc.restoreTrash(del.trashId);
    expect(svc.getWeek(sem.id, '2026-09-14').exercises.map((e) => e.title)).toEqual(['Laundry']);
  });
});

describe('schema v6', () => {
  it('migrating a v5 database gives each session its exercise’s status (v7: except "in progress" with several sessions) and each semester a personal subject', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir5 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v5-'));
    const v5 = openDatabase(dir5, { migrations: migrations.slice(0, 5) });
    const t = '2026-01-01T00:00:00.000Z';
    v5.db.exec(`INSERT INTO semesters (id, name, start_date, end_date, created_at, updated_at) VALUES
        (1, 'S', '2026-09-14', '2026-12-18', '${t}', '${t}');
      INSERT INTO semesters (id, name, start_date, end_date, created_at, updated_at, deleted_at, trash_batch_id) VALUES
        (2, 'Old', '2026-02-16', '2026-05-29', '${t}', '${t}', '${t}', 4);
      INSERT INTO trash_batches (id, kind, label, detail, deleted_at) VALUES (4, 'semester', 'Old', '', '${t}');
      INSERT INTO subjects (id, semester_id, name, color, created_at, updated_at) VALUES (1, 1, 'M', '#3366ff', '${t}', '${t}');
      INSERT INTO exercises (id, subject_id, title, planned_date, deadline_date, status, handed_in, created_at, updated_at) VALUES
        (7, 1, 'Done', '2026-09-16', '2026-09-18', 'completed', 1, '${t}', '${t}'),
        (8, 1, 'Started', '2026-09-16', NULL, 'in_progress', 0, '${t}', '${t}'),
        (9, 1, 'Fresh', '2026-09-16', '2026-09-20', 'not_started', 0, '${t}', '${t}');
      INSERT INTO exercise_plan_dates (exercise_id, date) VALUES
        (7, '2026-09-16'), (7, '2026-09-17'), (8, '2026-09-16'), (8, '2026-09-18'), (9, '2026-09-16');`);
    v5.db.close();
    const v6 = openDatabase(dir5);
    close = () => {
      v6.db.close();
      fs.rmSync(dir5, { recursive: true, force: true });
    };
    expect(v6.schemaVersion).toBe(migrations.length);
    expect(v6.backupsCreated).toHaveLength(1);
    const s6 = new StudyService(v6.db);
    expect(s6.getExercise(7)).toMatchObject({ status: 'completed', handedIn: true, sessions: [{ status: 'completed' }, { status: 'completed' }] });
    // Started, but no planned day is known to be worked on yet.
    expect(s6.getExercise(8)).toMatchObject({ status: 'in_progress', sessions: [{ status: 'not_started' }, { status: 'not_started' }] });
    expect(s6.getExercise(9)).toMatchObject({ status: 'not_started', sessions: [{ status: 'not_started' }] });
    expect(s6.listSubjects(1).map((s) => [s.name, s.personal])).toEqual([
      ['M', false],
      ['Personal', true],
    ]);
    // The trashed semester has one too, and gets it back on restore.
    s6.restoreTrash(4);
    expect(s6.listSubjects(2).map((s) => s.name)).toEqual(['Personal']);
    const second = `INSERT INTO subjects (semester_id, name, color, personal, created_at, updated_at) VALUES (1, 'P2', '#000000', 1, '${t}', '${t}')`;
    expect(() => v6.db.exec(second)).toThrow(/UNIQUE/);
  });
});

describe('lecture dates', () => {
  const lecture = (extra: object = {}) =>
    svc.createLecture({ subjectId: math.id, title: 'Tutorial', weekday: 3, startTime: '14:00', endTime: '15:00', ...extra });
  const edit = (id: number, extra: object = {}) =>
    svc.updateLecture(id, { subjectId: math.id, title: 'Tutorial', weekday: 3, startTime: '14:00', endTime: '15:00', ...extra });
  const dates = (lectureId: number) =>
    svc
      .getOutstanding(sem.id, '2026-12-31')
      .items.filter((i) => i.kind === 'lecture' && i.occurrence.lectureId === lectureId)
      .map((i) => i.date);

  it('runs all semester without dates, and only between its own dates with them', () => {
    const l = lecture();
    expect(l).toMatchObject({ startDate: null, endDate: null });
    expect(dates(l.id)).toHaveLength(14);
    edit(l.id, { startDate: '2026-09-28', endDate: '2026-10-21' });
    expect(dates(l.id)).toEqual(['2026-09-30', '2026-10-07', '2026-10-14', '2026-10-21']);
    expect(svc.getLecture(l.id)).toMatchObject({ startDate: '2026-09-28', endDate: '2026-10-21' });
    expect(svc.getWeek(sem.id, '2026-09-14').lectures).toHaveLength(0);
    expect(() => svc.setLectureCompleted(l.id, '2026-09-14', true)).toThrow(UserError);
    // Completion outside the range is kept and comes back when the range grows again.
    svc.setLectureCompleted(l.id, '2026-10-19', true);
    edit(l.id, { startDate: '2026-09-28', endDate: '2026-10-14' });
    expect(svc.getWeek(sem.id, '2026-10-19').lectures).toHaveLength(0);
    edit(l.id);
    expect(svc.getWeek(sem.id, '2026-10-19').lectures[0]).toMatchObject({ date: '2026-10-21', completed: true });
  });

  it('follows the semester when it has no dates of its own', () => {
    const short = lecture({ endDate: '2026-10-07' });
    const l = lecture({ title: 'Lecture' });
    svc.updateSemester(sem.id, { name: sem.name, startDate: '2026-09-21', endDate: '2026-12-18' });
    expect(dates(l.id)).toHaveLength(13);
    expect(dates(short.id)).toEqual(['2026-09-23', '2026-09-30', '2026-10-07']);
  });

  it('rejects dates outside the semester, in the wrong order, or without its weekday', () => {
    expect(() => lecture({ startDate: '2026-09-01' })).toThrow(/within the semester/);
    expect(() => lecture({ endDate: '2027-01-08' })).toThrow(/within the semester/);
    expect(() => lecture({ startDate: '2026-10-10', endDate: '2026-10-01' })).toThrow(/on or after/);
    expect(() => lecture({ startDate: '2026-10-01', endDate: '2026-10-06' })).toThrow(/no Wednesday/);
    expect(lecture({ startDate: '2026-10-07', endDate: '2026-10-07' }).startDate).toBe('2026-10-07');
  });
});

describe('breaks', () => {
  const autumn = () => svc.createBreak({ semesterId: sem.id, name: 'Autumn break', startDate: '2026-10-19', endDate: '2026-10-23' });

  it('cancels the lectures on its days but keeps exercises, exams and completion', () => {
    const mon = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    svc.createLecture({ subjectId: math.id, title: 'Sat', weekday: 6, startTime: '10:00', endTime: '12:00' });
    svc.setLectureCompleted(mon.id, '2026-10-19', true);
    const [e] = svc.createExercise({ subjectId: math.id, title: 'Sheet', description: '', plannedDates: ['2026-10-20'], deadlineDate: '2026-10-22' });
    svc.createExam({ subjectId: math.id, kind: 'midterm', title: '', date: '2026-10-21', startTime: null, endTime: null, location: '', notes: '' });
    const b = autumn();
    const week = svc.getWeek(sem.id, '2026-10-19');
    expect(week.lectures.map((l) => l.title)).toEqual(['Sat']);
    expect(week.breaks.map((x) => x.id)).toEqual([b.id]);
    expect(week.exercises.map((x) => x.id)).toEqual([e.id]);
    expect(week.exams).toHaveLength(1);
    expect(() => svc.setLectureCompleted(mon.id, '2026-10-19', false)).toThrow(/Autumn break/);
    // Not missed either, and the week picker names the break.
    expect(svc.getToday(sem.id, '2026-10-21')).toMatchObject({ todayBreak: { id: b.id } });
    expect(svc.getToday(sem.id, '2026-10-21').missedLectures.filter((o) => o.date >= '2026-10-19')).toEqual([]);
    expect(svc.getSemesterProgress(sem.id)[5]).toMatchObject({ weekStart: '2026-10-19', lectures: 1, breaks: ['Autumn break'] });
    // Removing the break brings the lecture back with its state.
    const del = svc.deleteBreak(b.id);
    expect(svc.getWeek(sem.id, '2026-10-19').lectures.find((l) => l.title === 'LA')?.completed).toBe(true);
    svc.restoreTrash(del.trashId);
    expect(svc.listBreaks(sem.id).map((x) => x.name)).toEqual(['Autumn break']);
  });

  it('is edited, listed by date, and validated against the semester', () => {
    const b = autumn();
    const h = svc.createBreak({ semesterId: sem.id, name: '', startDate: '2026-10-01', endDate: '2026-10-01' });
    expect(svc.listBreaks(sem.id).map((x) => x.id)).toEqual([h.id, b.id]);
    expect(svc.updateBreak(b.id, { semesterId: sem.id, name: 'Reading week', startDate: '2026-10-26', endDate: '2026-10-30' })).toMatchObject({
      name: 'Reading week',
      startDate: '2026-10-26',
    });
    // May run on past the end of the semester, but not lie outside it.
    expect(svc.createBreak({ semesterId: sem.id, name: 'Christmas', startDate: '2026-12-14', endDate: '2027-01-08' }).endDate).toBe('2027-01-08');
    expect(() => svc.createBreak({ semesterId: sem.id, name: 'x', startDate: '2027-01-04', endDate: '2027-01-08' })).toThrow(/within the semester/);
    expect(() => svc.createBreak({ semesterId: sem.id, name: 'x', startDate: '2026-10-09', endDate: '2026-10-05' })).toThrow(/on or after/);
  });

  it('goes to the trash with its semester and cannot be restored before it', () => {
    const b = autumn();
    const own = svc.deleteBreak(b.id);
    const semDel = svc.deleteSemester(sem.id);
    expect(() => svc.restoreTrash(own.trashId)).toThrow(/Restore semester/);
    svc.restoreTrash(semDel.trashId);
    svc.restoreTrash(own.trashId);
    expect(svc.listBreaks(sem.id)).toHaveLength(1);
    svc.purgeTrash(svc.deleteBreak(b.id).trashId);
    expect(svc.listBreaks(sem.id)).toHaveLength(0);
  });
});

describe('schema v8', () => {
  it('keeps existing lectures running all semester', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir7 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v7-'));
    const v7 = openDatabase(dir7, { migrations: migrations.slice(0, 7) });
    const t = '2026-01-01T00:00:00.000Z';
    v7.db.exec(`INSERT INTO semesters (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'S', '2026-09-14', '2026-12-18', '${t}', '${t}');
      INSERT INTO subjects (id, semester_id, name, color, created_at, updated_at) VALUES (1, 1, 'M', '#3366ff', '${t}', '${t}');
      INSERT INTO lectures (id, subject_id, title, weekday, start_time, end_time, created_at, updated_at) VALUES (5, 1, 'LA', 1, '10:00', '12:00', '${t}', '${t}');
      INSERT INTO lecture_occurrences (lecture_id, week_start, completed) VALUES (5, '2026-09-21', 1);`);
    v7.db.close();
    const v8 = openDatabase(dir7);
    close = () => {
      v8.db.close();
      fs.rmSync(dir7, { recursive: true, force: true });
    };
    expect(v8.schemaVersion).toBe(migrations.length);
    expect(v8.backupsCreated).toHaveLength(1);
    const s8 = new StudyService(v8.db);
    expect(s8.getLecture(5)).toMatchObject({ startDate: null, endDate: null });
    expect(s8.getWeek(1, '2026-09-21').lectures[0]).toMatchObject({ date: '2026-09-21', completed: true });
    expect(s8.getWeek(1, '2026-12-14').lectures).toHaveLength(1);
    expect(s8.listBreaks(1)).toEqual([]);
  });
});

describe('exercises with only a deadline', () => {
  const create = (extra: object = {}) =>
    svc.createExercise({ subjectId: math.id, title: 'Register for exams', description: '', plannedDates: [], deadlineDate: '2026-10-16', ...extra });

  it('have no sessions, show only on the deadline, and are settled by handing them in', () => {
    const [e] = create();
    expect(e).toMatchObject({ plannedDate: null, plannedDates: [], sessions: [], status: 'not_started', handedIn: false });
    const week = svc.getWeek(sem.id, '2026-10-12');
    expect(week.exercises.map((x) => x.id)).toEqual([e.id]);
    // Nothing to work on, so nothing counts towards the week's progress or the streak.
    expect(weekProgress(week)).toMatchObject({ exercises: 0, exercisesDone: 0 });
    expect(svc.getToday(sem.id, '2026-10-12').dueSoon.map((x) => x.id)).toEqual([e.id]);
    expect(svc.getToday(sem.id, '2026-10-12').planned).toEqual([]);
    const out = svc.getOutstanding(sem.id, '2026-10-20');
    expect(out.items).toEqual([expect.objectContaining({ kind: 'exercise', date: '2026-10-16', overdue: true })]);
    svc.setExerciseHandedIn(e.id, true);
    expect(svc.getExercise(e.id)).toMatchObject({ status: 'completed', handedIn: true, sessions: [] });
    expect(svc.getOutstanding(sem.id, '2026-10-20').items).toEqual([]);
  });

  it('never become done by themselves, but through their checklist', () => {
    const [e] = create({ checklist: [{ text: 'Fill in the form', done: false }] });
    expect(svc.getExercise(e.id).status).toBe('not_started');
    expect(svc.setChecklistItemDone(e.checklist[0].id, true).status).toBe('completed');
  });

  it('need a deadline: removing it, or all planned days of an exercise without one, is refused', () => {
    expect(() => create({ deadlineDate: null })).toThrow(/planned day|deadline/);
    const [e] = create();
    expect(() => svc.updateExercise({ id: e.id, scope: 'this', changes: { deadlineDate: null } })).toThrow(UserError);
    const [r] = svc.createExercise({ subjectId: math.id, title: 'Reading', description: '', plannedDates: ['2026-09-22'], deadlineDate: null });
    expect(() => svc.updateExercise({ id: r.id, scope: 'this', changes: { plannedDates: [] } })).toThrow(UserError);
    // Planning a day later turns it into an ordinary exercise; removing every day makes it deadline-only again.
    svc.updateExercise({ id: e.id, scope: 'this', changes: { plannedDates: ['2026-10-14'] } });
    expect(svc.getExercise(e.id)).toMatchObject({ plannedDate: '2026-10-14', sessions: [{ date: '2026-10-14', status: 'not_started' }] });
    svc.updateExercise({ id: e.id, scope: 'this', changes: { plannedDates: [] } });
    expect(svc.getExercise(e.id)).toMatchObject({ plannedDate: null, plannedDates: [], status: 'not_started' });
  });

  it('can recur, and series edits can drop the planned days of every occurrence', () => {
    const list = create({ recurrence: { intervalWeeks: 1, count: 3, firstNumber: 1 } });
    expect(list.map((x) => [x.deadlineDate, x.plannedDates])).toEqual([
      ['2026-10-16', []],
      ['2026-10-23', []],
      ['2026-10-30', []],
    ]);
    const [s] = svc.createExercise({
      subjectId: math.id,
      title: 'Sheet',
      description: '',
      plannedDates: ['2026-09-15'],
      deadlineDate: '2026-09-18',
      recurrence: { intervalWeeks: 1, count: 2, firstNumber: 1 },
    });
    svc.updateExercise({ id: s.id, scope: 'all', changes: { plannedDates: [] } });
    const all = svc.subjectOverview(sem.id)[0].exercises.filter((x) => x.seriesId === s.seriesId);
    expect(all.map((x) => x.plannedDates)).toEqual([[], []]);
    // Then the deadline can't be removed from the series.
    expect(() => svc.updateExercise({ id: s.id, scope: 'all', changes: { deadlineDate: null } })).toThrow(/without a planned day or a deadline/);
  });

  it('can be deleted and restored', () => {
    const [e] = create();
    const { trashId } = svc.deleteExercise(e.id, 'this');
    svc.restoreTrash(trashId);
    expect(svc.getExercise(e.id).deadlineDate).toBe('2026-10-16');
  });
});

describe('exam study period', () => {
  it("runs from the Monday after the semester's last week until the last exam", () => {
    // No exams: none.
    expect(svc.getWeek(sem.id, '2026-12-14').studyPeriod).toBeNull();
    // The semester ends Fri 18 Dec: the study weeks start Mon 21 Dec, also when the lectures end earlier.
    svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 3, startTime: '10:00', endTime: '12:00', endDate: '2026-12-02' });
    svc.createExam({ subjectId: math.id, kind: 'final', title: '', date: '2027-01-20', startTime: null, endTime: null, location: '', notes: '' });
    expect(svc.getWeek(sem.id, '2026-12-14').studyPeriod).toEqual({ startDate: '2026-12-21', endDate: '2027-01-20' });
    expect(svc.getToday(sem.id, '2026-11-01').studyPeriod).toEqual({ startDate: '2026-12-21', endDate: '2027-01-20' });
    // The week picker lists its weeks after the semester's, without overlap.
    const weeks = svc.getSemesterProgress(sem.id);
    expect(weeks.at(-1)).toMatchObject({ weekStart: '2027-01-18', study: true });
    expect(weeks.filter((w) => w.study).map((w) => w.weekStart)).toEqual(['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18']);
    // A semester ending on a Sunday: the next day.
    svc.updateSemester(sem.id, { name: sem.name, startDate: sem.startDate, endDate: '2026-12-20' });
    expect(svc.getWeek(sem.id, '2026-12-14').studyPeriod!.startDate).toBe('2026-12-21');
  });

  it('may hold breaks, up to the last exam', () => {
    // Without a study period, a break after the semester is refused.
    const christmas = { semesterId: sem.id, name: 'Christmas', startDate: '2026-12-24', endDate: '2027-01-01' };
    expect(() => svc.createBreak(christmas)).toThrow(/within the semester\./);
    const exam = svc.createExam({ subjectId: math.id, kind: 'final', title: '', date: '2027-01-20', startTime: null, endTime: null, location: '', notes: '' });
    expect(svc.getStudyPeriod(sem.id)).toEqual({ startDate: '2026-12-21', endDate: '2027-01-20' });
    const b = svc.createBreak(christmas);
    expect(svc.getWeek(sem.id, '2026-12-28').breaks.map((x) => x.name)).toEqual(['Christmas']);
    expect(svc.getSemesterProgress(sem.id).find((w) => w.weekStart === '2026-12-21')).toMatchObject({ study: true, breaks: ['Christmas'] });
    expect(svc.getToday(sem.id, '2026-12-29').todayBreak?.id).toBe(b.id);
    // Up to the last exam's day, not after it.
    expect(svc.createBreak({ ...christmas, name: 'Exam day', startDate: '2027-01-20', endDate: '2027-01-22' }).startDate).toBe('2027-01-20');
    expect(() => svc.createBreak({ ...christmas, name: 'x', startDate: '2027-01-21', endDate: '2027-01-22' })).toThrow(
      /within the semester or its exam study period/,
    );
    expect(() => svc.updateBreak(b.id, { ...christmas, startDate: '2027-02-01', endDate: '2027-02-05' })).toThrow(/exam study period/);
    // A break left outside when the study period goes away is kept.
    svc.deleteExam(exam.id);
    expect(svc.getStudyPeriod(sem.id)).toBeNull();
    expect(svc.listBreaks(sem.id).map((x) => x.name)).toEqual(['Christmas', 'Exam day']);
  });

  it('is left out when the last exam is within the semester', () => {
    svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    svc.createExam({ subjectId: math.id, kind: 'midterm', title: '', date: '2026-12-18', startTime: null, endTime: null, location: '', notes: '' });
    expect(svc.getWeek(sem.id, '2026-11-02').studyPeriod).toBeNull();
    expect(svc.getSemesterProgress(sem.id).some((w) => w.study)).toBe(false);
    expect(svc.getSemesterProgress(sem.id).at(-1)!.weekStart).toBe('2026-12-14');
  });
});

describe('schema v9', () => {
  it('keeps every exercise, lets one have only a deadline and still cascades', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir8 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v8-'));
    const v8 = openDatabase(dir8, { migrations: migrations.slice(0, 8) });
    const t = '2026-01-01T00:00:00.000Z';
    v8.db.exec(`INSERT INTO semesters (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'S', '2026-09-14', '2026-12-18', '${t}', '${t}');
      INSERT INTO subjects (id, semester_id, name, color, created_at, updated_at) VALUES (1, 1, 'M', '#3366ff', '${t}', '${t}');
      INSERT INTO exercise_series (id, subject_id, base_title, interval_weeks, next_number, created_at, updated_at) VALUES (3, 1, 'Set', 1, 2, '${t}', '${t}');
      INSERT INTO exercises (id, subject_id, series_id, sequence_number, title, planned_date, deadline_date, status, handed_in, overrides, created_at, updated_at) VALUES
        (7, 1, 3, 1, 'Set 01', '2026-09-16', '2026-09-18', 'completed', 1, '["title"]', '${t}', '${t}'),
        (8, 1, NULL, NULL, 'Reading', '2026-09-17', NULL, 'in_progress', 0, '[]', '${t}', '${t}');
      INSERT INTO exercise_plan_dates (exercise_id, date, status) VALUES (7, '2026-09-16', 'completed'), (7, '2026-09-17', 'completed'), (8, '2026-09-17', 'in_progress');
      INSERT INTO exercise_checklist_items (exercise_id, position, text, done) VALUES (7, 0, 'Step', 1);`);
    v8.db.close();
    const v9 = openDatabase(dir8);
    close = () => {
      v9.db.close();
      fs.rmSync(dir8, { recursive: true, force: true });
    };
    expect(v9.schemaVersion).toBe(migrations.length);
    expect(v9.backupsCreated).toHaveLength(1);
    const s9 = new StudyService(v9.db);
    expect(s9.getExercise(7)).toMatchObject({
      seriesId: 3,
      plannedDates: ['2026-09-16', '2026-09-17'],
      deadlineDate: '2026-09-18',
      status: 'completed',
      handedIn: true,
      overrides: ['title'],
      checklist: [{ text: 'Step', done: true }],
    });
    expect(s9.getExercise(8)).toMatchObject({ plannedDates: ['2026-09-17'], deadlineDate: null, status: 'in_progress' });
    s9.updateExercise({ id: 7, scope: 'this', changes: { plannedDates: [] } });
    expect(s9.getExercise(7)).toMatchObject({ plannedDate: null, plannedDates: [] });
    // The database itself refuses an exercise with neither.
    expect(() => v9.db.exec('UPDATE exercises SET deadline_date = NULL, handed_in = 0 WHERE id = 7')).toThrow();
    v9.db.exec('DELETE FROM exercises WHERE id = 7');
    expect(v9.db.prepare('SELECT count(*) AS n FROM exercise_checklist_items WHERE exercise_id = 7').get()).toEqual({ n: 0 });
  });
});

describe('subject credits and results', () => {
  it('stores a grade with two decimals, credits with decimals, and keeps them on a plain rename', () => {
    const s = svc.createSubject({ semesterId: sem.id, name: 'Physics', color: '#ff0000', credits: 7.5, grade: 4.12 });
    expect(s).toMatchObject({ assessment: 'grade', credits: 7.5, grade: 4.12, passed: null });
    // Callers that only send name and colour leave the result alone.
    expect(svc.updateSubject(s.id, { semesterId: sem.id, name: 'Physics I', color: '#ff0000' })).toMatchObject({ credits: 7.5, grade: 4.12 });
    expect(svc.updateSubject(s.id, { semesterId: sem.id, name: 'Physics I', color: '#ff0000', grade: null })).toMatchObject({ grade: null, credits: 7.5 });
    expect(math).toMatchObject({ assessment: 'grade', credits: null, grade: null, passed: null });
  });

  it('refuses grades outside 1-6, more than two decimals and negative credits', () => {
    const base = { semesterId: sem.id, name: 'X', color: '#ff0000' };
    expect(() => svc.createSubject({ ...base, grade: 6.5 })).toThrow(UserError);
    expect(() => svc.createSubject({ ...base, grade: 0.5 })).toThrow(UserError);
    expect(() => svc.createSubject({ ...base, grade: 4.125 })).toThrow(/two decimals/);
    expect(() => svc.createSubject({ ...base, credits: -1 })).toThrow(UserError);
    expect(() => svc.createSubject({ ...base, credits: Number.NaN })).toThrow(UserError);
    expect(svc.createSubject({ ...base, grade: 6, credits: 0 })).toMatchObject({ grade: 6, credits: 0 });
  });

  it('pass/fail subjects have no grade; switching the kind clears the other result', () => {
    const s = svc.createSubject({ semesterId: sem.id, name: 'Lab', color: '#ff0000', assessment: 'pass_fail', credits: 3, passed: true, grade: 5 });
    expect(s).toMatchObject({ assessment: 'pass_fail', grade: null, passed: true });
    const g = svc.updateSubject(s.id, { semesterId: sem.id, name: 'Lab', color: '#ff0000', assessment: 'grade' });
    expect(g).toMatchObject({ assessment: 'grade', grade: null, passed: null, credits: 3 });
    const back = svc.updateSubject(s.id, { semesterId: sem.id, name: 'Lab', color: '#ff0000', grade: 5.5 });
    expect(back).toMatchObject({ grade: 5.5 });
    expect(svc.updateSubject(back.id, { semesterId: sem.id, name: 'Lab', color: '#ff0000', assessment: 'pass_fail' })).toMatchObject({
      grade: null,
      passed: null,
    });
  });

  it('the personal subject never gets credits or a result', () => {
    const personal = svc.listSubjects(sem.id).find((s) => s.personal)!;
    expect(svc.updateSubject(personal.id, { semesterId: sem.id, name: 'Me', color: '#64748b', credits: 5, grade: 6 })).toMatchObject({
      name: 'Me',
      credits: null,
      grade: null,
    });
  });
});

describe('semester overview and activity', () => {
  const exam = (date: string) => ({ subjectId: math.id, kind: 'final' as const, title: '', date, startTime: null, endTime: null, location: '', notes: '' });

  it('lists every semester with its study period and its subjects without the personal one', () => {
    const spring = svc.createSemester({ name: 'Spring 2027', startDate: '2027-02-15', endDate: '2027-05-28' });
    svc.createExam(exam('2027-01-20'));
    const list = svc.listSemesterOverview();
    expect(list.map((o) => o.semester.name)).toEqual(['Spring 2027', 'Autumn 2026']);
    expect(list[1].studyPeriod).toEqual({ startDate: '2026-12-21', endDate: '2027-01-20' });
    expect(list[1].subjects.map((s) => s.name)).toEqual(['Mathematics']);
    expect(list[0]).toMatchObject({ semester: { id: spring.id }, studyPeriod: null, subjects: [] });
  });

  it('counts lectures and sessions per subject and day, without personal tasks', () => {
    const physics = svc.createSubject({ semesterId: sem.id, name: 'Physics', color: '#ff0000' });
    const personal = svc.listSubjects(sem.id).find((s) => s.personal)!;
    const lecture = svc.createLecture({ subjectId: math.id, title: 'LA', weekday: 1, startTime: '10:00', endTime: '12:00' });
    svc.setLectureCompleted(lecture.id, '2026-09-14', true);
    const [ex] = svc.createExercise({ subjectId: physics.id, title: 'Sheet', description: '', plannedDates: ['2026-09-14', '2026-09-15'], deadlineDate: '2026-09-18' });
    svc.setSessionStatus(ex.id, '2026-09-15', 'completed');
    svc.createExercise({ subjectId: personal.id, title: 'Laundry', description: '', plannedDates: ['2026-09-14'], deadlineDate: null });

    const days = svc.getSemesterActivity(sem.id);
    expect(days[0].date).toBe('2026-09-14');
    expect(days[days.length - 1].date).toBe('2026-12-18');
    expect(days).toHaveLength(96);
    const byDate = new Map(days.map((d) => [d.date, d.subjects]));
    expect(byDate.get('2026-09-14')).toEqual(
      expect.arrayContaining([
        { subjectId: math.id, done: 1, total: 1 },
        { subjectId: physics.id, done: 0, total: 1 },
      ]),
    );
    expect(byDate.get('2026-09-14')).toHaveLength(2);
    expect(byDate.get('2026-09-15')).toEqual([{ subjectId: physics.id, done: 1, total: 1 }]);
    expect(byDate.get('2026-09-16')).toEqual([]);
    expect(byDate.get('2026-09-21')).toEqual([{ subjectId: math.id, done: 0, total: 1 }]);
  });

  it('runs to the end of the exam study period', () => {
    svc.createExam(exam('2027-01-20'));
    const days = svc.getSemesterActivity(sem.id);
    expect(days[days.length - 1].date).toBe('2027-01-20');
  });
});

describe('schema v10', () => {
  it('gives existing subjects a grade assessment without credits or result', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir9 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v9-'));
    const v9 = openDatabase(dir9, { migrations: migrations.slice(0, 9) });
    const t = '2026-01-01T00:00:00.000Z';
    v9.db.exec(`INSERT INTO semesters (id, name, start_date, end_date, created_at, updated_at) VALUES (1, 'S', '2026-09-14', '2026-12-18', '${t}', '${t}');
      INSERT INTO subjects (id, semester_id, name, color, personal, created_at, updated_at) VALUES (1, 1, 'M', '#3366ff', 0, '${t}', '${t}'), (2, 1, 'Personal', '#64748b', 1, '${t}', '${t}');
      INSERT INTO lectures (id, subject_id, title, weekday, start_time, end_time, created_at, updated_at) VALUES (5, 1, 'LA', 1, '10:00', '12:00', '${t}', '${t}');`);
    v9.db.close();
    const v10 = openDatabase(dir9);
    close = () => {
      v10.db.close();
      fs.rmSync(dir9, { recursive: true, force: true });
    };
    expect(v10.schemaVersion).toBe(migrations.length);
    expect(v10.backupsCreated).toHaveLength(1);
    const s10 = new StudyService(v10.db);
    expect(s10.listSubjects(1)).toEqual([
      expect.objectContaining({ id: 1, name: 'M', assessment: 'grade', credits: null, grade: null, passed: null, personal: false }),
      expect.objectContaining({ id: 2, personal: true, credits: null }),
    ]);
    expect(s10.getLecture(5)).toMatchObject({ title: 'LA' });
    // The database itself refuses impossible values.
    expect(() => v10.db.exec('UPDATE subjects SET grade = 7 WHERE id = 1')).toThrow();
    expect(() => v10.db.exec("UPDATE subjects SET assessment = 'stars' WHERE id = 1")).toThrow();
  });
});

describe('schema v11', () => {
  it('keeps existing series numbered', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir10 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v10-'));
    const v10 = openDatabase(dir10, { migrations: migrations.slice(0, 10) });
    const old = new StudyService(v10.db);
    const s = old.createSemester({ name: 'S', startDate: '2026-09-14', endDate: '2026-12-18' });
    const m = old.createSubject({ semesterId: s.id, name: 'M', color: '#3366ff' });
    v10.db.exec(`INSERT INTO exercise_series (id, subject_id, base_title, interval_weeks, next_number, created_at, updated_at)
        VALUES (7, ${m.id}, 'Problem Set', 1, 3, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
      INSERT INTO exercises (id, subject_id, series_id, sequence_number, title, planned_date, deadline_date, created_at, updated_at) VALUES
        (1, ${m.id}, 7, 1, 'Problem Set 01', '2026-09-15', '2026-09-18', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
        (2, ${m.id}, 7, 2, 'Problem Set 02', '2026-09-22', '2026-09-25', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
      INSERT INTO exercise_plan_dates (exercise_id, date) VALUES (1, '2026-09-15'), (2, '2026-09-22');`);
    v10.db.close();
    const v11 = openDatabase(dir10);
    close = () => {
      v11.db.close();
      fs.rmSync(dir10, { recursive: true, force: true });
    };
    expect(v11.schemaVersion).toBe(migrations.length);
    expect(v11.backupsCreated).toHaveLength(1);
    const s11 = new StudyService(v11.db);
    expect(s11.getSeries(7)).toMatchObject({ baseTitle: 'Problem Set', numbered: true, nextNumber: 3 });
    expect([1, 2].map((id) => s11.getExercise(id).title)).toEqual(['Problem Set 01', 'Problem Set 02']);
    expect(s11.extendSeries(7, 1)[0]).toMatchObject({ title: 'Problem Set 03', plannedDates: ['2026-09-29'], deadlineDate: '2026-10-02' });
    expect(() => v11.db.exec('UPDATE exercise_series SET numbered = 2 WHERE id = 7')).toThrow();
  });
});

describe('schema v12', () => {
  it('keeps every exercise and allows sessions after the deadline', async () => {
    close();
    const { migrations } = await import('../src/main/db/migrations');
    const dir11 = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-v11-'));
    const v11 = openDatabase(dir11, { migrations: migrations.slice(0, 11) });
    const old = new StudyService(v11.db);
    const s = old.createSemester({ name: 'S', startDate: '2026-09-14', endDate: '2026-12-18' });
    const m = old.createSubject({ semesterId: s.id, name: 'M', color: '#3366ff' });
    const [a] = old.createExercise({ subjectId: m.id, title: 'Sheet', description: 'd', plannedDates: ['2026-09-15', '2026-09-17'], deadlineDate: '2026-09-18', checklist: [{ text: 'One', done: true }, { text: 'Two', done: false }] });
    old.setSessionStatus(a.id, '2026-09-15', 'completed');
    const [b] = old.createExercise({ subjectId: m.id, title: 'Sign up', description: '', plannedDates: [], deadlineDate: '2026-09-20' });
    // The old schema refuses a planned day after the deadline.
    expect(() => v11.db.exec(`UPDATE exercises SET planned_date = '2026-09-19' WHERE id = ${a.id}`)).toThrow();
    v11.db.close();
    const v12 = openDatabase(dir11);
    close = () => {
      v12.db.close();
      fs.rmSync(dir11, { recursive: true, force: true });
    };
    expect(v12.schemaVersion).toBe(migrations.length);
    expect(v12.backupsCreated).toHaveLength(1);
    const s12 = new StudyService(v12.db);
    expect(s12.getExercise(a.id)).toMatchObject({
      title: 'Sheet',
      description: 'd',
      plannedDates: ['2026-09-15', '2026-09-17'],
      deadlineDate: '2026-09-18',
      sessions: [
        { date: '2026-09-15', status: 'completed' },
        { date: '2026-09-17', status: 'not_started' },
      ],
      checklist: [
        { text: 'One', done: true },
        { text: 'Two', done: false },
      ],
    });
    expect(s12.getExercise(b.id)).toMatchObject({ plannedDates: [], deadlineDate: '2026-09-20' });
    // A late session now works, and an exercise still needs a planned day or a deadline.
    s12.moveExercise(a.id, '2026-09-17', '2026-09-22');
    expect(lateDates(s12.getExercise(a.id))).toEqual(['2026-09-22']);
    expect(() => v12.db.exec(`UPDATE exercises SET planned_date = NULL, deadline_date = NULL WHERE id = ${b.id}`)).toThrow();
  });
});
