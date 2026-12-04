// Demo semester for manual testing and the README screenshots (`npm run seed-demo -- <empty folder>`).
// Never used by the app itself. Completion states are derived from `today`, so the data looks like a
// semester in progress: past lectures and exercises (and their sessions) are mostly done, a few are left open on purpose.
import { dateInWeek, weeksBetween, type ISODate } from '../shared/dates';
import type { Assessment, ExamKind, Exercise, Id } from '../shared/types';
import type { StudyService } from './service';

const SEMESTER = { name: 'Autumn Semester 2026', startDate: '2026-09-14', endDate: '2026-12-18' };

const SUBJECTS = {
  chemistry: { name: 'Chemistry', color: '#ec4899', credits: 6 },
  cs: { name: 'Computer Science', color: '#14b8a6', credits: 8 },
  math: { name: 'Mathematics', color: '#4f6bed', credits: 10 },
  physics: { name: 'Physics', color: '#f97316', credits: 7.5 },
} as const;

interface PastSubject {
  name: string;
  color: string;
  credits: number;
  assessment?: Assessment;
  grade?: number;
  passed?: boolean;
  /** Weekly lecture: [weekday, start, end] (all completed except the first week's). */
  lecture?: [number, string, string];
}

/** Two finished semesters with results, for the Semesters page (overview, averages, trend, activity). */
const PAST_SEMESTERS: { name: string; startDate: ISODate; endDate: ISODate; subjects: PastSubject[] }[] = [
  {
    name: 'Autumn Semester 2025',
    startDate: '2025-09-15',
    endDate: '2025-12-19',
    subjects: [
      { name: 'Introduction to Programming', color: '#14b8a6', credits: 8, grade: 5.25 },
      { name: 'Calculus', color: '#4f6bed', credits: 7, grade: 4.5 },
      { name: 'General Physics', color: '#f97316', credits: 7, grade: 4.75 },
      { name: 'Study Skills', color: '#64748b', credits: 2, assessment: 'pass_fail', passed: true },
    ],
  },
  {
    name: 'Spring Semester 2026',
    startDate: '2026-02-16',
    endDate: '2026-05-29',
    subjects: [
      { name: 'Linear Algebra', color: '#4f6bed', credits: 7, grade: 5.5, lecture: [1, '10:15', '12:00'] },
      { name: 'Object-Oriented Programming', color: '#14b8a6', credits: 8, grade: 5.75, lecture: [2, '14:15', '16:00'] },
      { name: 'Thermodynamics', color: '#f97316', credits: 6, grade: 3.75, lecture: [3, '08:15', '10:00'] },
      { name: 'Chemistry Basics', color: '#ec4899', credits: 5, grade: 4.12, lecture: [4, '10:15', '12:00'] },
      { name: 'Academic Writing', color: '#a855f7', credits: 3, assessment: 'pass_fail', passed: true, lecture: [5, '13:15', '15:00'] },
    ],
  },
];
type SubjectKey = keyof typeof SUBJECTS;

// [subject, title, weekday (1 = Mon), start, end, first / last lecture (default: the semester's)]
const LECTURES: [SubjectKey, string, number, string, string, ISODate?, ISODate?][] = [
  ['math', 'Linear Algebra', 1, '10:15', '12:00'],
  ['chemistry', 'General Chemistry', 1, '14:15', '16:00'],
  ['physics', 'Mechanics', 2, '10:15', '12:00'],
  ['cs', 'Algorithms & Data Structures', 2, '14:15', '16:00'],
  ['math', 'Analysis I', 3, '08:15', '10:00'],
  ['chemistry', 'Organic Chemistry', 3, '10:15', '12:00'],
  ['cs', 'Discrete Structures', 3, '13:15', '15:00'],
  ['physics', 'Electromagnetism', 4, '08:15', '10:00'],
  ['math', 'Analysis Exercise Class', 4, '13:15', '15:00'],
  ['cs', 'Programming Tutorial', 4, '13:15', '14:45'],
  ['chemistry', 'Chemistry Exercise Class', 5, '10:15', '12:00'],
  ['physics', 'Physics Lab', 5, '13:15', '17:00'],
  ['math', 'Exam Revision', 5, '08:15', '10:00', '2026-11-20', '2026-12-18'],
];

/** No lectures on these days. */
const BREAKS = [{ name: 'Autumn break', startDate: '2026-10-26', endDate: '2026-10-30' }];
/** In the exam study period (21 Dec – 1 Feb), so added once the exams exist. */
const STUDY_BREAKS = [{ name: 'Christmas holidays', startDate: '2026-12-24', endDate: '2027-01-01' }];

interface DemoExercise {
  /** 'personal' = a personal task (the semester's built-in subject). */
  subject: SubjectKey | 'personal';
  title: string;
  plannedDates: ISODate[];
  /** null = no deadline (done once the work is done, overdue after the last planned day). */
  deadlineDate: ISODate | null;
  /** Recurring: repeats every `interval` weeks, `count` times. */
  every?: { interval: number; count: number };
  /** Checklist steps (copied to every occurrence of a series). */
  steps?: string[];
}

const EXERCISES: DemoExercise[] = [
  { subject: 'math', title: 'Problem Set', plannedDates: ['2026-09-15'], deadlineDate: '2026-09-18', every: { interval: 1, count: 14 } },
  { subject: 'math', title: 'Linear Algebra Sheet', plannedDates: ['2026-09-17', '2026-09-20'], deadlineDate: '2026-09-21', every: { interval: 1, count: 13 } },
  { subject: 'cs', title: 'Coding Assignment', plannedDates: ['2026-09-16'], deadlineDate: '2026-09-18', every: { interval: 1, count: 14 } },
  {
    subject: 'physics',
    title: 'Lab Report',
    plannedDates: ['2026-09-19', '2026-09-24'],
    deadlineDate: '2026-09-28',
    every: { interval: 2, count: 7 },
    steps: ['Collect measurements', 'Analyse the data', 'Plot the results', 'Write the discussion', 'Proofread'],
  },
  { subject: 'physics', title: 'Mechanics Problems', plannedDates: ['2026-09-22'], deadlineDate: '2026-09-23', every: { interval: 1, count: 13 } },
  { subject: 'chemistry', title: 'Worksheet', plannedDates: ['2026-09-16'], deadlineDate: '2026-09-21', every: { interval: 2, count: 7 } },
  {
    subject: 'chemistry',
    title: 'Essay: Chemical Bonding',
    plannedDates: ['2026-09-26', '2026-09-27'],
    deadlineDate: '2026-09-29',
    steps: ['Read the sources', 'Outline', 'Write the draft', 'Edit and cite'],
  },
  { subject: 'cs', title: 'Git Basics Quiz', plannedDates: ['2026-09-24'], deadlineDate: '2026-09-25' },
  {
    subject: 'cs',
    title: 'Project Proposal',
    plannedDates: ['2026-10-03', '2026-10-04'],
    deadlineDate: '2026-10-06',
    steps: ['Pick a topic', 'Research related work', 'Write the proposal', 'Ask for feedback'],
  },
  { subject: 'math', title: 'Midterm Preparation', plannedDates: ['2026-10-26', '2026-10-28', '2026-10-31', '2026-11-01'], deadlineDate: '2026-11-02' },
  { subject: 'physics', title: 'Presentation: Pendulum Experiment', plannedDates: ['2026-11-12', '2026-11-15'], deadlineDate: '2026-11-17' },
  // Without a deadline: only on the "To do" row.
  { subject: 'chemistry', title: 'Reading: Atomic Structure', plannedDates: ['2026-09-18'], deadlineDate: null },
  { subject: 'chemistry', title: 'Reading: Periodic Table', plannedDates: ['2026-09-25'], deadlineDate: null },
  { subject: 'chemistry', title: 'Reading: Reaction Kinetics', plannedDates: ['2026-10-08', '2026-10-09'], deadlineDate: null },
  // Deadline only: nothing to work on, only on the "Due" row.
  { subject: 'physics', title: 'Sign up for a lab group', plannedDates: [], deadlineDate: '2026-09-16' },
  // Personal tasks.
  { subject: 'personal', title: 'Renew bike insurance', plannedDates: ['2026-09-21'], deadlineDate: '2026-09-23' },
  { subject: 'personal', title: 'Call the landlord about the heating', plannedDates: ['2026-09-21'], deadlineDate: null },
  {
    subject: 'personal',
    title: 'Apply for student job',
    plannedDates: ['2026-09-29', '2026-10-01'],
    deadlineDate: '2026-10-02',
    steps: ['Update CV', 'Write cover letter', 'Send application'],
  },
  { subject: 'personal', title: 'Register for the exam session', plannedDates: [], deadlineDate: '2026-10-16' },
];

// [subject, kind, title, date, start, end, room]
const EXAMS: [SubjectKey, ExamKind, string, ISODate, string | null, string | null, string][] = [
  ['math', 'midterm', '', '2026-11-04', '10:15', '12:00', 'HG F 1'],
  ['physics', 'midterm', 'Mechanics Midterm', '2026-11-11', '08:15', '10:00', 'HPH G 2'],
  ['cs', 'endterm', '', '2026-12-16', '14:15', '16:00', 'CAB G 61'],
  ['chemistry', 'final', '', '2027-01-25', null, null, ''],
  ['math', 'final', 'Analysis & Linear Algebra', '2027-02-01', '09:00', '12:00', 'HG E 7'],
];


/** Past lecture occurrences left uncompleted ("title|date"), so the Outstanding view has something to show. */
const MISSED_LECTURES = new Set(['Analysis I|2026-09-16', 'Programming Tutorial|2026-09-24', 'Electromagnetism|2026-10-01']);
/** Exercises left "not started" although their deadline passed (overdue). */
const OVERDUE_EXERCISES = new Set(['Git Basics Quiz', 'Mechanics Problems 01', 'Reading: Periodic Table']);
/** Exercises worked through (all planned days past) but not handed in yet, while their deadline is still ahead. */
const DONE_NOT_HANDED_IN = new Set(['Essay: Chemical Bonding']);
/** Overdue exercises with a session planned after their deadline to catch up (only while that day is still ahead). */
const LATE_SESSIONS: [string, ISODate][] = [['Mechanics Problems 01', '2026-10-01']];

export interface DemoSummary {
  semesterId: Id;
  subjects: number;
  lectures: number;
  exercises: number;
  tasks: number;
  exams: number;
  breaks: number;
}

/** Fills an empty database with the demo semester. Runs in one transaction. */
export function seedDemo(svc: StudyService, today: ISODate): DemoSummary {
  return svc.tx(() => {
    for (const past of PAST_SEMESTERS) {
      const ps = svc.createSemester({ name: past.name, startDate: past.startDate, endDate: past.endDate });
      for (const { lecture, ...subject } of past.subjects) {
        const id = svc.createSubject({ semesterId: ps.id, ...subject }).id;
        if (!lecture) continue;
        const l = svc.createLecture({ subjectId: id, title: subject.name, weekday: lecture[0], startTime: lecture[1], endTime: lecture[2] });
        for (const week of weeksBetween(ps.startDate, ps.endDate).slice(1)) svc.setLectureCompleted(l.id, week, true);
      }
    }

    const sem = svc.createSemester(SEMESTER);
    const subjectIds = {} as Record<SubjectKey | 'personal', Id>;
    for (const [key, s] of Object.entries(SUBJECTS) as [SubjectKey, (typeof SUBJECTS)[SubjectKey]][]) {
      subjectIds[key] = svc.createSubject({ semesterId: sem.id, ...s }).id;
    }
    subjectIds.personal = svc.listSubjects(sem.id).find((s) => s.personal)!.id;

    for (const b of BREAKS) svc.createBreak({ semesterId: sem.id, ...b });
    const onBreak = (d: ISODate) => BREAKS.some((b) => b.startDate <= d && d <= b.endDate);

    for (const [subject, title, weekday, startTime, endTime, startDate, endDate] of LECTURES) {
      const lecture = svc.createLecture({ subjectId: subjectIds[subject], title, weekday, startTime, endTime, startDate, endDate });
      for (const week of weeksBetween(sem.startDate, sem.endDate)) {
        const date = dateInWeek(week, weekday);
        const held = date >= (startDate ?? sem.startDate) && date <= (endDate ?? sem.endDate) && !onBreak(date);
        if (held && date < today && !MISSED_LECTURES.has(`${title}|${date}`)) {
          svc.setLectureCompleted(lecture.id, week, true);
        }
      }
    }

    const exercises: Exercise[] = [];
    for (const e of EXERCISES) {
      exercises.push(
        ...svc.createExercise({
          subjectId: subjectIds[e.subject],
          title: e.title,
          description: '',
          plannedDates: e.plannedDates,
          deadlineDate: e.deadlineDate,
          checklist: (e.steps ?? []).map((text) => ({ text, done: false })),
          recurrence: e.every && { intervalWeeks: e.every.interval, count: e.every.count, firstNumber: 1 },
        }),
      );
    }
    for (const e of exercises) {
      if (OVERDUE_EXERCISES.has(e.title)) continue;
      // Handed in (due before today) or done: every step ticked; in progress: the first half.
      // Without a deadline: done once its planned days are past.
      const handedIn = e.deadlineDate !== null && e.deadlineDate < today;
      const started = e.plannedDate !== null && e.plannedDate < today;
      const plannedPast = started && e.plannedDates[e.plannedDates.length - 1] < today;
      const worked = !handedIn && plannedPast && (e.deadlineDate === null || DONE_NOT_HANDED_IN.has(e.title));
      const done = handedIn || worked ? e.checklist : started ? e.checklist.slice(0, Math.ceil(e.checklist.length / 2)) : [];
      for (const step of done) svc.setChecklistItemDone(step.id, true);
      if (handedIn) svc.setExerciseHandedIn(e.id, true);
      else if (worked) svc.setExerciseStatus(e.id, 'completed');
      else if (started) {
        // Started: past sessions done, later ones not started; when every session is past, the last is still in progress.
        for (const d of e.plannedDates) {
          const last = d === e.plannedDates[e.plannedDates.length - 1];
          svc.setSessionStatus(e.id, d, d >= today ? 'not_started' : last ? 'in_progress' : 'completed');
        }
      }
    }

    for (const [title, date] of LATE_SESSIONS) {
      const e = exercises.find((x) => x.title === title)!;
      if (date >= today) svc.updateExercise({ id: e.id, scope: 'this', changes: { plannedDates: [...e.plannedDates, date] } });
    }

    for (const [subject, kind, title, date, startTime, endTime, location] of EXAMS) {
      svc.createExam({ subjectId: subjectIds[subject], kind, title, date, startTime, endTime, location, notes: '' });
    }
    for (const b of STUDY_BREAKS) svc.createBreak({ semesterId: sem.id, ...b });

    return {
      semesterId: sem.id,
      subjects: Object.keys(SUBJECTS).length,
      lectures: LECTURES.length,
      exercises: exercises.filter((e) => e.subjectId !== subjectIds.personal).length,
      tasks: exercises.filter((e) => e.subjectId === subjectIds.personal).length,
      exams: EXAMS.length,
      breaks: BREAKS.length + STUDY_BREAKS.length,
    };
  });
}
