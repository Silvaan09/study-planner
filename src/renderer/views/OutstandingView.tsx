import { useMemo, useState, type CSSProperties, type DragEvent } from 'react';
import { api } from '../api';
import { useLoad, useUi } from '../ui';
import { addDays, diffDays, formatDate, startOfWeek, todayISO, type ISODate } from '../../shared/dates';
import {
  EXERCISE_STAGE_LABEL,
  daysLate,
  deadlineOnly,
  exerciseDueBy,
  exerciseStage,
  exerciseStages,
  type Exercise,
  type ExerciseStage,
  type Id,
  type OutstandingItem,
  type Semester,
  type Subject,
} from '../../shared/types';
import { ExerciseDialog } from '../dialogs';
import { useExerciseProgress, useWeekCompletion } from '../actions';
import { Alert, Calendar, Check, Flag, StatusIcon } from '../components/Icons';
import { FocusPill } from '../components/FocusPill';
import { ChecklistProgress } from '../components/Checklist';
import { lateLabel } from '../components/PlannedDay';
import { PLAN_DAYS, outstandingCounts, overdueLook, planDays, plannable, subjectBacklog } from '../outstanding';
import { BacklogCard, PlanItCard, type DayDropProps } from './OutstandingPanels';

function dayHeading(date: ISODate, today: ISODate): string {
  const d = diffDays(today, date);
  const base = formatDate(date, { weekday: true, year: date.slice(0, 4) !== today.slice(0, 4) });
  if (d === 0) return `Today · ${base}`;
  if (d === -1) return `Yesterday · ${base}`;
  if (d === 1) return `Tomorrow · ${base}`;
  return base;
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function OutstandingView({
  semester,
  showWeek,
  focus,
  clearFocus,
  toggleFocus,
}: {
  semester: Semester;
  showWeek: (weekStart: ISODate) => void;
  /** Subject picked in the sidebar: only its items are listed. */
  focus: Subject | null;
  clearFocus: () => void;
  /** Focus a subject from the backlog panel (or clear it, if it's the focused one). */
  toggleFocus: (id: Id) => void;
}) {
  const ui = useUi();
  const completing = useWeekCompletion(semester.id);
  const progress = useExerciseProgress(semester.id);
  const today = todayISO();
  const { data } = useLoad(() => api.getOutstanding(semester.id, today), [semester.id, today]);
  const subjects = data?.subjects ?? [];
  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const items = useMemo(() => {
    const all = data?.items ?? [];
    if (!focus) return all;
    return all.filter((i) => (i.kind === 'lecture' ? i.occurrence.subjectId : i.exercise.subjectId) === focus.id);
  }, [data, focus]);

  const groups = useMemo(() => {
    const m = new Map<ISODate, OutstandingItem[]>();
    for (const item of items) {
      if (!m.has(item.date)) m.set(item.date, []);
      m.get(item.date)!.push(item);
    }
    return [...m.entries()];
  }, [items]);

  // An exercise with several open sessions has a row for each, but counts once.
  const counts = useMemo(() => outstandingCounts(items, today), [items, today]);

  // Side panels (wide windows only, see styles.css): the backlog of every subject, focus or not, and the coming days.
  const backlog = useMemo(() => subjectBacklog(data?.items ?? [], subjects, today), [data, subjects, today]);
  const { data: weeks } = useLoad(
    () => Promise.all([...new Set([startOfWeek(today), startOfWeek(addDays(today, PLAN_DAYS - 1))])].map((w) => api.getWeek(semester.id, w))),
    [semester.id, today],
  );
  const days = useMemo(() => planDays(weeks ?? [], today), [weeks, today]);
  const colorOf = (subjectId: Id) => subjectById.get(subjectId)?.color ?? '#888';
  const dim = (subjectId: Id) => (focus && subjectId !== focus.id ? 'dimmed' : '');

  // Dragging an exercise from the list onto a day of "Plan it" adds a session there (also after the deadline).
  const [dragged, setDragged] = useState<Exercise | null>(null);
  /** The row being dragged (an exercise can have several). */
  const [draggedRow, setDraggedRow] = useState<string | null>(null);
  const [overDay, setOverDay] = useState<ISODate | null>(null);
  const startDrag = (ev: DragEvent, e: Exercise, row: string) => {
    ev.dataTransfer.setData('text/plain', e.title);
    ev.dataTransfer.effectAllowed = 'copy';
    // A compact card under the pointer instead of the whole wide row.
    const ghost = document.createElement('div');
    ghost.className = 'plan-ghost with-bar';
    ghost.style.setProperty('--c', colorOf(e.subjectId));
    const title = document.createElement('strong');
    title.textContent = e.title;
    const sub = document.createElement('small');
    sub.textContent = subjectById.get(e.subjectId)?.name ?? '';
    ghost.append(title, sub);
    document.body.appendChild(ghost);
    ev.dataTransfer.setDragImage(ghost, 18, 18);
    setTimeout(() => ghost.remove(), 0);
    setDragged(e);
    setDraggedRow(row);
  };
  const endDrag = () => {
    setDragged(null);
    setDraggedRow(null);
    setOverDay(null);
  };
  const addSession = (e: Exercise, day: ISODate) =>
    ui.run(async () => {
      const before = e.plannedDates;
      const plan = (plannedDates: ISODate[]) => api.updateExercise({ id: e.id, scope: 'this', changes: { plannedDates } });
      await plan([...before, day]);
      const late = e.deadlineDate !== null && day > e.deadlineDate;
      ui.toast(`Planned a session of "${e.title}" on ${formatDate(day, { weekday: true })}${late ? ', after its deadline' : ''}`, {
        kind: 'success',
        action: { label: 'Undo', run: () => void ui.run(() => plan(before)) },
      });
    });
  const dropProps: DayDropProps = (day) => ({
    onDragOver: (ev) => {
      if (!dragged) return;
      if (!dragged.plannedDates.includes(day)) {
        ev.preventDefault();
        ev.dataTransfer.dropEffect = 'copy';
      }
      if (overDay !== day) setOverDay(day);
    },
    onDragLeave: (ev) => {
      if (!(ev.currentTarget as HTMLElement).contains(ev.relatedTarget as Node)) setOverDay((d) => (d === day ? null : d));
    },
    onDrop: (ev) => {
      ev.preventDefault();
      const e = dragged;
      endDrag();
      if (e && !e.plannedDates.includes(day)) void addSession(e, day);
    },
  });

  const completeLecture = (item: Extract<OutstandingItem, { kind: 'lecture' }>) => {
    const o = item.occurrence;
    void ui.run(async () => {
      await completing([o.weekStart], () => api.setLectureCompleted(o.lectureId, o.weekStart, true));
      ui.toast(`"${o.title}" (${formatDate(o.date, { weekday: true })}) completed`, {
        kind: 'success',
        action: { label: 'Undo', run: () => void ui.run(() => api.setLectureCompleted(o.lectureId, o.weekStart, false)) },
      });
    });
  };

  return (
    <div className="page out-page">
      <header className="view-header">
        <div className="week-title">
          <h1>Outstanding</h1>
          <div className="week-sub">Scheduled lectures and unfinished exercises</div>
        </div>
        <span className="spacer" />
        <FocusPill subject={focus} onClear={clearFocus} />
      </header>

      <div className="out-layout">
        <div className="out-col">
          <div className="stat-row">
            <div className={`stat ${counts.overdue ? 'stat-danger' : ''}`}>
              <Alert size={18} />
              <div>
                <strong>{counts.overdue}</strong>
                <span>overdue exercise{counts.overdue === 1 ? '' : 's'}</span>
              </div>
            </div>
            <div className="stat" title="Exercises and tasks not finished yet that are planned for today or earlier, or due within the next 7 days">
              <StatusIcon status="in_progress" size={18} />
              <div>
                <strong>{counts.open}</strong>
                <span>open exercise{counts.open === 1 ? '' : 's'}</span>
              </div>
            </div>
            <div className="stat">
              <Calendar size={18} />
              <div>
                <strong>{counts.lectures}</strong>
                <span>lecture{counts.lectures === 1 ? '' : 's'} to catch up on</span>
              </div>
            </div>
          </div>

          {data && items.length === 0 && (
            <div className="empty-state">
              <Check size={36} />
              <h2>All caught up</h2>
              <p>No uncompleted lectures or open exercises {focus ? `in ${focus.name}` : 'in this semester'}.</p>
            </div>
          )}

          <div className="outstanding-list">
            {groups.map(([date, items]) => (
              <section key={date} className={`day-group ${date < today ? 'past' : date === today ? 'today' : ''}`}>
                <h3>{dayHeading(date, today)}</h3>
                {items.map((item) => {
                  if (item.kind === 'lecture') {
                    const o = item.occurrence;
                    const s = subjectById.get(o.subjectId);
                    return (
                      <div key={`l${o.lectureId}-${o.weekStart}`} className="out-item with-bar" style={{ '--c': s?.color } as CSSProperties}>
                        <button className="check-btn" onClick={() => completeLecture(item)} title="Mark lecture as completed">
                          <Check size={14} />
                        </button>
                        <div className="out-main">
                          <div className="out-title">
                            <span className="kind-tag">Lecture</span> {o.title}
                          </div>
                          <div className="out-meta">
                            <span className="subject-dot" /> {s?.name} · {o.startTime}–{o.endTime}
                          </div>
                        </div>
                        <button className="icon-btn" onClick={() => showWeek(o.weekStart)} title="Show in timetable">
                          <Calendar size={15} />
                        </button>
                      </div>
                    );
                  }
                  // One row per open session (item.session), or the exercise's row under its deadline (null).
                  const e = item.exercise;
                  const s = subjectById.get(e.subjectId);
                  const row = `e${e.id}-${item.session ?? 'due'}`;
                  const late = diffDays(exerciseDueBy(e), today);
                  const left = -late;
                  const look = overdueLook(item, today);
                  const sessionLate = item.session ? daysLate(e, item.session) : 0;
                  const sessions = e.plannedDates.length;
                  const what =
                    item.session !== null
                      ? sessions > 1 && `session ${e.plannedDates.indexOf(item.session) + 1} of ${sessions}`
                      : deadlineOnly(e)
                        ? 'deadline only'
                        : e.status === 'completed' && 'ready to hand in';
                  return (
                    <div
                      key={row}
                      className={`out-item with-bar ${look === 'overdue' ? 'overdue' : ''} ${draggedRow === row ? 'dragging' : ''}`}
                      style={{ '--c': s?.color } as CSSProperties}
                      draggable={plannable(e)}
                      onDragStart={(ev) => startDrag(ev, e, row)}
                      onDragEnd={endDrag}
                    >
                      <select
                        className={`status-select status-${e.status}`}
                        value={exerciseStage(e)}
                        onChange={(ev) => void progress.setStage(e, ev.target.value as ExerciseStage, { toast: !e.deadlineDate })}
                      >
                        {exerciseStages(e).map((st) => (
                          <option key={st} value={st}>
                            {EXERCISE_STAGE_LABEL[st]}
                          </option>
                        ))}
                      </select>
                      <div
                        className="out-main clickable"
                        onClick={() => ui.dialog((close) => <ExerciseDialog semester={semester} subjects={subjects} exerciseId={e.id} close={close} />)}
                      >
                        <div className="out-title">
                          <span className="kind-tag">{s?.personal ? 'Task' : 'Exercise'}</span> {e.title}
                        </div>
                        <div className="out-meta">
                          <span className="subject-dot" /> {s?.name}
                          {what && ` · ${what}`}
                          {sessionLate > 0 && (
                            <>
                              {' · '}
                              <span className="late-text">{lateLabel(sessionLate)}</span>
                            </>
                          )}
                          {e.deadlineDate ? (
                            <>
                              {' · '}
                              <Flag size={11} /> due {formatDate(e.deadlineDate, { weekday: true })}
                            </>
                          ) : (
                            ' · no deadline'
                          )}
                          {e.checklist.length > 0 && e.status !== 'completed' && (
                            <>
                              {' · '}
                              <ChecklistProgress exercise={e} compact />
                            </>
                          )}
                        </div>
                      </div>
                      {look ? (
                        <span className={`badge ${look === 'late' ? 'badge-warn' : 'badge-danger'}`}>
                          <Alert size={12} /> <span className="cap-trim">Overdue · {plural(late, 'day')}</span>
                        </span>
                      ) : !e.deadlineDate ? null : left <= 2 ? (
                        <span className="badge badge-warn"><span className="cap-trim">{left === 0 ? 'Due today' : left === 1 ? 'Due tomorrow' : 'Due in 2 days'}</span></span>
                      ) : (
                        <span className="badge"><span className="cap-trim">Due in {plural(left, 'day')}</span></span>
                      )}
                      <button className="icon-btn" onClick={() => showWeek(startOfWeek(item.date))} title="Show in timetable">
                        <Calendar size={15} />
                      </button>
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
          {items.length > 0 && <p className="muted small list-foot">Lectures are listed from the day they take place until you mark them completed.</p>}
        </div>
        {data && (
          <aside className="out-side">
            <BacklogCard rows={backlog} focus={focus} toggleFocus={toggleFocus} />
            <PlanItCard
              days={days}
              today={today}
              dragged={dragged}
              overDay={overDay}
              dropProps={dropProps}
              colorOf={colorOf}
              dim={dim}
              showDay={(d) => showWeek(startOfWeek(d))}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
