import { diffDays, type ISODate } from './dates';
import type { ReleaseNotes } from './releaseNotes';
import type { ThemeId } from './themes';

export type Id = number;

export type ExerciseStatus = 'not_started' | 'in_progress' | 'completed';
export const EXERCISE_STATUSES: ExerciseStatus[] = ['not_started', 'in_progress', 'completed'];
export const EXERCISE_STATUS_LABEL: Record<ExerciseStatus, string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Done',
};

/** Where an exercise stands overall: its work status, or handed in (done and the deadline dealt with). */
export type ExerciseStage = ExerciseStatus | 'handed_in';
export const EXERCISE_STAGES: ExerciseStage[] = [...EXERCISE_STATUSES, 'handed_in'];
export const EXERCISE_STAGE_LABEL: Record<ExerciseStage, string> = { ...EXERCISE_STATUS_LABEL, handed_in: 'Handed in' };
export function exerciseStage(e: Pick<Exercise, 'status' | 'handedIn'>): ExerciseStage {
  return e.handedIn ? 'handed_in' : e.status;
}
/** The stages an exercise can be in: without a deadline there is nothing to hand in. */
export function exerciseStages(e: Pick<Exercise, 'deadlineDate'>): ExerciseStage[] {
  return e.deadlineDate ? EXERCISE_STAGES : EXERCISE_STATUSES;
}
/** Nothing left to do: handed in, or (without a deadline) done. */
export function exerciseSettled(e: Pick<Exercise, 'deadlineDate' | 'status' | 'handedIn'>): boolean {
  return e.deadlineDate ? e.handedIn : e.status === 'completed';
}
/** The work status of the session planned on `date` (the exercise's own status if it isn't planned that day). */
export function sessionStatus(e: Pick<Exercise, 'sessions' | 'status'>, date: ISODate): ExerciseStatus {
  return e.sessions.find((s) => s.date === date)?.status ?? e.status;
}
/** The last day before an unsettled exercise counts as overdue: its deadline, or without one its last planned day. */
export function exerciseDueBy(e: Pick<Exercise, 'deadlineDate' | 'plannedDates'>): ISODate {
  return e.deadlineDate ?? e.plannedDates[e.plannedDates.length - 1];
}
/** Only a deadline, no days to work on it (e.g. signing up for something). */
export function deadlineOnly(e: Pick<Exercise, 'plannedDates'>): boolean {
  return e.plannedDates.length === 0;
}
/**
 * How many days a planned day lies after the exercise's deadline (a late session, catching up): 0 if it's on or before
 * the deadline, or there is none. Late sessions are allowed; the UI marks them in amber. The deadline still decides
 * when the exercise is overdue.
 */
export function daysLate(e: Pick<Exercise, 'deadlineDate'>, date: ISODate): number {
  return e.deadlineDate !== null && date > e.deadlineDate ? diffDays(e.deadlineDate, date) : 0;
}
/** The planned days after the deadline. */
export function lateDates(e: Pick<Exercise, 'deadlineDate' | 'plannedDates'>): ISODate[] {
  return e.plannedDates.filter((d) => daysLate(e, d) > 0);
}

/** Scope for edits/deletes of recurring items. */
export type Scope = 'this' | 'future' | 'all';

export interface Semester {
  id: Id;
  name: string;
  startDate: ISODate;
  endDate: ISODate;
}

export interface Subject {
  id: Id;
  semesterId: Id;
  name: string;
  color: string;
  /**
   * The semester's built-in subject for personal tasks (exactly one per semester, listed last). Its exercises are
   * "tasks"; it has no lectures or exams and can't be deleted.
   */
  personal: boolean;
  /** How the subject is assessed: a grade (Swiss scale, 1–6, 6 best) or pass/fail. Always 'grade' for the personal subject. */
  assessment: Assessment;
  /** Credits (ECTS); decimals allowed. null = not set (always for the personal subject). */
  credits: number | null;
  /** 'grade' subjects: the grade, 1.00–6.00 with at most two decimals; null = no result yet. */
  grade: number | null;
  /** 'pass_fail' subjects: the result; null = no result yet. */
  passed: boolean | null;
}

export type Assessment = 'grade' | 'pass_fail';

/** A recurring weekly lecture definition. */
export interface Lecture {
  id: Id;
  subjectId: Id;
  title: string;
  weekday: number; // 1 = Monday ... 7 = Sunday
  startTime: string; // "HH:MM"
  endTime: string;
  /** First / last day it can take place; null = the semester's start / end (and follows changes to them). */
  startDate: ISODate | null;
  endDate: ISODate | null;
}

/** A break or holiday of a semester: no lectures take place on its days (exercises, tasks and exams are unaffected). */
export interface SemesterBreak {
  id: Id;
  semesterId: Id;
  /** Optional; see breakTitle. */
  name: string;
  startDate: ISODate;
  endDate: ISODate;
}

/** The break's name, or "Holiday" (one day) / "Break" when it has none. */
export function breakTitle(b: Pick<SemesterBreak, 'name' | 'startDate' | 'endDate'>): string {
  return b.name || (b.startDate === b.endDate ? 'Holiday' : 'Break');
}

/** The break covering `date`, if any. */
export function breakOn(breaks: SemesterBreak[], date: ISODate): SemesterBreak | undefined {
  return breaks.find((b) => b.startDate <= date && date <= b.endDate);
}

/**
 * The exam study period of a semester, worked out from its dates and exams: from the Monday after the semester's
 * last week until the day of the last exam (never overlapping semester weeks). Null when no exam comes later.
 */
export interface StudyPeriod {
  startDate: ISODate;
  endDate: ISODate;
}

/** Whether `date` lies in the study period. */
export function inStudyPeriod(p: StudyPeriod | null, date: ISODate): boolean {
  return p !== null && p.startDate <= date && date <= p.endDate;
}

/** One concrete weekly occurrence of a lecture. */
export interface LectureOccurrence {
  lectureId: Id;
  subjectId: Id;
  title: string;
  date: ISODate;
  weekStart: ISODate;
  startTime: string;
  endTime: string;
  completed: boolean;
}

export interface ExerciseSeries {
  id: Id;
  subjectId: Id;
  baseTitle: string;
  intervalWeeks: number;
  nextNumber: number;
  /** true: occurrences are titled "<baseTitle> 01", "… 02"; false: every occurrence has the base title. */
  numbered: boolean;
}

export type OverridableField = 'title' | 'description' | 'plannedDate' | 'deadlineDate' | 'subjectId' | 'checklist';

/** One step of an exercise's checklist. */
export interface ChecklistItem {
  id: Id;
  text: string;
  done: boolean;
}

export interface ChecklistItemInput {
  text: string;
  done: boolean;
}

/** One day an exercise is planned to be worked on, with its own progress. */
export interface ExerciseSession {
  date: ISODate;
  status: ExerciseStatus;
}

export interface Exercise {
  id: Id;
  subjectId: Id;
  seriesId: Id | null;
  sequenceNumber: number | null;
  title: string;
  description: string;
  /** Earliest planned date (same as plannedDates[0]); null when it has only a deadline. */
  plannedDate: ISODate | null;
  /**
   * Every day this exercise is planned to be worked on, sorted ascending. Empty = deadline only (see deadlineOnly):
   * there is always at least one planned day or a deadline.
   */
  plannedDates: ISODate[];
  /** The planned days with their own progress, in the same order as plannedDates. */
  sessions: ExerciseSession[];
  /** null = no deadline: nothing to hand in; overdue once the last planned day has passed (see exerciseDueBy). */
  deadlineDate: ISODate | null;
  /**
   * Progress of the work as a whole. Becomes done once every session is, or every step of its checklist; in progress
   * once any session or step is started (and follows them when they are unticked). Can also be set by hand.
   */
  status: ExerciseStatus;
  /** Handed in / dealt with by the deadline (the "Due" side). Implies status 'completed'; always false without a deadline. */
  handedIn: boolean;
  /** Optional sub-steps, in order. */
  checklist: ChecklistItem[];
  /**
   * Fields changed on this occurrence individually (series members only). 'plannedDate' covers all planned dates;
   * 'checklist' means its steps (not their done state) differ from the series.
   */
  overrides: OverridableField[];
}

export type ExamKind = 'midterm' | 'endterm' | 'final' | 'other';
export const EXAM_KINDS: ExamKind[] = ['midterm', 'endterm', 'final', 'other'];
export const EXAM_KIND_LABEL: Record<ExamKind, string> = {
  midterm: 'Midterm',
  endterm: 'Endterm',
  final: 'Final',
  other: 'Exam',
};

export interface Exam {
  id: Id;
  subjectId: Id;
  kind: ExamKind;
  /** Optional; the kind's label is shown when empty (see examTitle). */
  title: string;
  date: ISODate;
  /** "HH:MM" or null when the time isn't known yet. */
  startTime: string | null;
  endTime: string | null;
  location: string;
  notes: string;
}

/** The exam's own title, or its kind ("Midterm") when it has none. */
export function examTitle(e: Pick<Exam, 'title' | 'kind'>): string {
  return e.title || EXAM_KIND_LABEL[e.kind];
}

/** Completion counts of one week, as shown in the timetable header. */
export interface WeekProgress {
  lectures: number;
  lecturesDone: number;
  /** Exercise sessions (planned days) in the week; an exercise planned on two days of it counts twice. */
  exercises: number;
  exercisesDone: number;
  exercisesInProgress: number;
}

export interface SemesterWeekProgress extends WeekProgress {
  weekStart: ISODate;
  /** Titles of the breaks touching this week (see breakTitle). */
  breaks: string[];
  /** The week overlaps the exam study period. */
  study: boolean;
}

export interface WeekData {
  weekStart: ISODate;
  subjects: Subject[];
  lectures: LectureOccurrence[];
  /** Exercises with a planned date or the deadline within the week. */
  exercises: Exercise[];
  series: ExerciseSeries[];
  /** Exams on a day of the week. */
  exams: Exam[];
  /** Breaks overlapping the week (lectures don't take place on their days). */
  breaks: SemesterBreak[];
  /** The semester's exam study period (also when it doesn't touch this week). */
  studyPeriod: StudyPeriod | null;
}

export type OutstandingItem =
  | { kind: 'lecture'; date: ISODate; occurrence: LectureOccurrence }
  | {
      kind: 'exercise';
      /** The open session's day, or (no open session left) the deadline (without one, the last planned day). */
      date: ISODate;
      exercise: Exercise;
      /**
       * The session this row stands for: one row per session whose circle isn't ticked. null = nothing left to work
       * on, the exercise's single row under its deadline (deadline only, or every session ticked: ready to hand in).
       */
      session: ISODate | null;
      /** The exercise is overdue (unsettled and past exerciseDueBy): the same on every row of it. */
      overdue: boolean;
    };

export interface Outstanding {
  subjects: Subject[];
  items: OutstandingItem[];
}

export interface SubjectOverview {
  subject: Subject;
  lectures: Lecture[];
  series: (ExerciseSeries & { occurrenceCount: number })[];
  /** Live exercises of the subject (series occurrences and standalone), by deadline. */
  exercises: Exercise[];
  exerciseCount: number;
  /** Live exams of the subject, by date. */
  exams: Exam[];
}

/** Consecutive days with everything done (see computeStreak). */
export interface Streak {
  current: number;
  best: number;
  /** Today's state: 'done' counts towards the streak, 'open' doesn't break it (yet), 'empty' = nothing scheduled. */
  today: 'done' | 'open' | 'empty';
}

/** Everything the Today view shows. */
export interface TodayData {
  today: ISODate;
  subjects: Subject[];
  /** Today's lecture occurrences, by start time. */
  lectures: LectureOccurrence[];
  /** Lecture occurrences of the next 7 days after today (for "Up next" once today's are over). */
  upcomingLectures: LectureOccurrence[];
  /** Exercises planned for today, any status. */
  planned: Exercise[];
  /** Exercises not handed in with a deadline today or within the next 7 days, by deadline. */
  dueSoon: Exercise[];
  /** Unsettled exercises whose deadline (or, without one, last planned day) has passed, oldest first. */
  overdue: Exercise[];
  /** Past lecture occurrences (before today) that aren't completed. */
  missedLectures: LectureOccurrence[];
  /** Exams from today on, by date. */
  exams: Exam[];
  /** The break today falls in, if any. */
  todayBreak: SemesterBreak | null;
  /** The semester's exam study period (see StudyPeriod). */
  studyPeriod: StudyPeriod | null;
  streak: Streak;
}

export type TrashKind =
  | 'semester'
  | 'subject'
  | 'lecture'
  | 'lecture_occurrences'
  | 'exercise'
  | 'exercise_occurrences'
  | 'exercise_series'
  | 'exam'
  | 'break';

export interface TrashEntry {
  id: Id;
  kind: TrashKind;
  label: string;
  detail: string;
  deletedAt: string;
  itemCount: number;
}

export interface AppInfo {
  version: string;
  dataDir: string;
  dbPath: string;
  backupDir: string;
  schemaVersion: number;
  isDev: boolean;
}

/** Where a backup file came from (from its file name, see src/main/db/backups.ts). */
export type BackupKind = 'auto' | 'manual' | 'pre-migration' | 'pre-restore' | 'other';

export interface BackupInfo {
  /** File name inside the backups folder (what restoreBackup takes). */
  file: string;
  kind: BackupKind;
  /** The name given when making it in Settings (from the file name), else null. */
  name: string | null;
  /** When it was made: local time "YYYY-MM-DDTHH:MM:SS" from the file name, else the file's modification time. */
  createdAt: string;
  size: number;
}

/** "Start with Windows". Only available in the installed app (not in development). */
export interface AutostartState {
  available: boolean;
  enabled: boolean;
}

// ---- Inputs ----

export interface SemesterInput {
  name: string;
  startDate: ISODate;
  endDate: ISODate;
}

export interface SubjectInput {
  semesterId: Id;
  name: string;
  color: string;
  /** Left out: 'grade' when creating, unchanged when updating. Changing it clears the result of the other kind. */
  assessment?: Assessment;
  /** Left out: unchanged (none when creating); null clears. Ignored for the personal subject. */
  credits?: number | null;
  grade?: number | null;
  passed?: boolean | null;
}

/** A semester with what the Semesters page needs: its exam study period and its (non-personal) subjects. */
export interface SemesterOverview {
  semester: Semester;
  studyPeriod: StudyPeriod | null;
  subjects: Subject[];
}

/** One day of a semester's activity grid: per subject, its lectures + exercise sessions that day and how many are done. */
export interface ActivityDay {
  date: ISODate;
  /** Only subjects with something on that day; never the personal subject. */
  subjects: { subjectId: Id; done: number; total: number }[];
}

export interface LectureInput {
  subjectId: Id;
  title: string;
  weekday: number;
  startTime: string;
  endTime: string;
  /** Within the semester; null / omitted = from the semester's start / until its end. */
  startDate?: ISODate | null;
  endDate?: ISODate | null;
}

export interface BreakInput {
  semesterId: Id;
  name: string;
  startDate: ISODate;
  endDate: ISODate;
}

export interface ExerciseCreateInput {
  subjectId: Id;
  title: string;
  description: string;
  /** Days to work on it. For a recurring exercise, this pattern repeats in every occurrence. Empty = deadline only. */
  plannedDates: ISODate[];
  /** null = no deadline (then at least one planned day is needed). */
  deadlineDate: ISODate | null;
  status?: ExerciseStatus;
  /** Ignored without a deadline. Requires status 'completed' (or none: then it is set). Recurring: first occurrence only, like status. */
  handedIn?: boolean;
  /** For a recurring exercise, every occurrence gets these steps (only the first keeps their done state). */
  checklist?: ChecklistItemInput[];
  recurrence?: {
    intervalWeeks: number;
    count: number;
    /** The first occurrence's number (default 1). */
    firstNumber?: number;
    /** false: every occurrence gets the title as entered, without a number (default true). */
    numbered?: boolean;
  };
}

export interface ExerciseChanges {
  /** For scope 'this': the full title. For 'future'/'all': the series base title. */
  title?: string;
  /**
   * Scope 'all' only: whether the series' titles carry a number. Changing it retitles every occurrence (an
   * individually changed title is a conflict, like a changed series title).
   */
  numbered?: boolean;
  description?: string;
  subjectId?: Id;
  /** For 'future'/'all': the same pattern is applied to each affected occurrence, shifted by its position in the series. */
  plannedDates?: ISODate[];
  /** null removes the deadline (and clears handedIn). */
  deadlineDate?: ISODate | null;
  /**
   * Applies to this exercise only: 'completed' / 'not_started' also set every session, 'in_progress' leaves the
   * sessions as they are. A status other than 'completed' also clears handedIn. Without it, the status moves up to
   * done when every session or every checklist step is.
   */
  status?: ExerciseStatus;
  /** Applies to this exercise only. true also sets status 'completed'. */
  handedIn?: boolean;
  /**
   * The full checklist. For 'future'/'all' the steps are copied to each affected occurrence (keeping the done state
   * of steps it already had); done states set here apply to this exercise only, like status.
   */
  checklist?: ChecklistItemInput[];
}

export interface ExerciseUpdateInput {
  id: Id;
  scope: Scope;
  changes: ExerciseChanges;
  /**
   * How to treat other occurrences that were modified individually.
   * Undefined = ask first (the call returns the conflicts without changing anything).
   */
  overridePolicy?: 'overwrite' | 'keep';
}

export interface OverrideConflict {
  id: Id;
  title: string;
  fields: OverridableField[];
}

export type ExerciseUpdateResult = { status: 'updated'; count: number } | { status: 'conflicts'; conflicts: OverrideConflict[] };

export interface ExamInput {
  subjectId: Id;
  kind: ExamKind;
  title: string;
  date: ISODate;
  startTime: string | null;
  endTime: string | null;
  location: string;
  notes: string;
}

/** State of the auto-updater (GitHub releases), pushed to the renderer whenever it changes. */
export type UpdateStatus =
  | { state: 'disabled' } // development builds
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'up-to-date'; checkedAt: string }
  | { state: 'downloading'; version: string; percent: number }
  | { state: 'ready'; version: string }
  | { state: 'error'; message: string };

export interface DeleteResult {
  trashId: Id;
  label: string;
}

/** Every call the renderer can make into the data layer. */
export interface StudyApi {
  appInfo(): AppInfo;

  listSemesters(): Semester[];
  createSemester(input: SemesterInput): Semester;
  updateSemester(id: Id, input: SemesterInput): Semester;
  deleteSemester(id: Id): DeleteResult;
  /** Every semester (newest first) with its study period and subjects (without the personal one). */
  listSemesterOverview(): SemesterOverview[];
  /** Every day from the semester's start to the end of its exam study period (or its end), in order. */
  getSemesterActivity(semesterId: Id): ActivityDay[];

  listSubjects(semesterId: Id): Subject[];
  subjectOverview(semesterId: Id): SubjectOverview[];
  createSubject(input: SubjectInput): Subject;
  updateSubject(id: Id, input: SubjectInput): Subject;
  deleteSubject(id: Id): DeleteResult;

  createLecture(input: LectureInput): Lecture;
  updateLecture(id: Id, input: LectureInput): Lecture;
  getLecture(id: Id): Lecture;
  /** weekStart identifies the occurrence for scopes 'this' and 'future'. */
  deleteLecture(id: Id, scope: Scope, weekStart: ISODate): DeleteResult;
  setLectureCompleted(lectureId: Id, weekStart: ISODate, completed: boolean): void;

  /** Breaks of a semester, by start date. */
  listBreaks(semesterId: Id): SemesterBreak[];
  createBreak(input: BreakInput): SemesterBreak;
  updateBreak(id: Id, input: BreakInput): SemesterBreak;
  deleteBreak(id: Id): DeleteResult;

  getExercise(id: Id): Exercise;
  getSeries(id: Id): ExerciseSeries;
  createExercise(input: ExerciseCreateInput): Exercise[];
  updateExercise(input: ExerciseUpdateInput): ExerciseUpdateResult;
  /** Work status of the whole exercise (see ExerciseChanges.status). Anything but 'completed' also clears handedIn. */
  setExerciseStatus(id: Id, status: ExerciseStatus): void;
  /** Progress of one session (planned day); the exercise's status follows (done once every session is). Returns the updated exercise. */
  setSessionStatus(id: Id, date: ISODate, status: ExerciseStatus): Exercise;
  /** Handing in also marks the work completed; taking it back leaves the status as it is. */
  setExerciseHandedIn(id: Id, handedIn: boolean): void;
  /** Quick reschedule (drag & drop) of one planned date. Always applies to this occurrence only. Deadlines move via updateExercise (scope 'this'). */
  moveExercise(id: Id, fromDate: ISODate, toDate: ISODate): Exercise;
  deleteExercise(id: Id, scope: Scope): DeleteResult;
  extendSeries(seriesId: Id, count: number): Exercise[];
  /** Ticks one checklist step; the exercise's status follows (in progress once a step is, done once every step is). */
  setChecklistItemDone(itemId: Id, done: boolean): Exercise;

  getExam(id: Id): Exam;
  createExam(input: ExamInput): Exam;
  updateExam(id: Id, input: ExamInput): Exam;
  deleteExam(id: Id): DeleteResult;

  getWeek(semesterId: Id, weekStart: ISODate): WeekData;
  getOutstanding(semesterId: Id, today: ISODate): Outstanding;
  /** Progress of every week of the semester and of its exam study period, in order (for the week picker). */
  getSemesterProgress(semesterId: Id): SemesterWeekProgress[];
  getToday(semesterId: Id, today: ISODate): TodayData;
  /** The semester's exam study period (breaks may lie in it too), or null. */
  getStudyPeriod(semesterId: Id): StudyPeriod | null;

  listTrash(): TrashEntry[];
  restoreTrash(id: Id): void;
  purgeTrash(id: Id): void;
  emptyTrash(): void;

  /** Settings → Create backup now; `name` (optional) goes into the file name, see backupNameError. */
  createBackup(name?: string): string;
  openDataFolder(): void;
  /** The backups folder's backups, newest first. */
  listBackups(): BackupInfo[];
  /**
   * Replaces the whole database with a backup from the backups folder (by file name). The current state is backed up
   * first ("pre-restore"); an older backup is upgraded. The renderer reloads afterwards.
   */
  restoreBackup(file: string): void;
  /** Like restoreBackup, for a .db file picked in an open dialog. false = cancelled. */
  restoreBackupFromFile(): boolean;

  getAutostart(): AutostartState;
  /** Start with Windows (minimized). */
  setAutostart(enabled: boolean): AutostartState;

  getUpdateStatus(): UpdateStatus;
  /** Looks for a newer release on GitHub (downloaded in the background when there is one). */
  checkForUpdates(): void;
  /** Quits, installs the downloaded update and restarts. */
  installUpdate(): void;

  /** The running version's release notes if they haven't been shown yet (see src/main/whatsNew.ts), else null. */
  getWhatsNew(): ReleaseNotes | null;
  /** The running version's release notes (GitHub release text, else its CHANGELOG.md entry). */
  getReleaseNotes(): ReleaseNotes;
  markWhatsNewSeen(): void;
  /** Opens an https:// link in the browser. */
  openExternalLink(url: string): void;

  /** The colour theme, kept by the main process (window background, title bar; see src/main/theme.ts). */
  getTheme(): ThemeId;
  setTheme(theme: ThemeId): void;
}

export type ApiMethod = keyof StudyApi;

export type ApiResponse<T> = { ok: true; value: T } | { ok: false; error: string; userError: boolean };
