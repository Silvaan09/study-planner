import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { api } from '../api';
import { useLoad, useNow } from '../ui';
import { formatDate, startOfWeek, todayISO, weeksBetween, type ISODate } from '../../shared/dates';
import { weekStatus } from '../../shared/progress';
import type { ExerciseStatus, Semester, SemesterWeekProgress } from '../../shared/types';
import { ChevronDown, StatusIcon } from './Icons';

const STATUS_TEXT: Record<ExerciseStatus, string> = { not_started: 'Not started', in_progress: 'In progress', completed: 'Completed' };

function statusTitle(p: SemesterWeekProgress | undefined): string | undefined {
  const status = p && weekStatus(p);
  if (!p || !status) return 'Nothing planned this week';
  const exercises = `${p.exercisesDone}/${p.exercises} exercises`;
  // Study weeks never have lectures.
  return `${STATUS_TEXT[status]} · ${p.study ? exercises : `${p.lecturesDone}/${p.lectures} lectures, ${exercises}`}`;
}

/**
 * "Jump to semester week" dropdown: the semester's weeks, then those of the exam study period after it. Each week
 * shows whether it's completed, in progress or not started; the real current week has its own colour.
 */
export function WeekPicker({ semester, weekStart, onChange }: { semester: Semester; weekStart: ISODate; onChange: (w: ISODate) => void }) {
  const semWeeks = useMemo(() => weeksBetween(semester.startDate, semester.endDate), [semester]);
  const { data: progress } = useLoad(() => api.getSemesterProgress(semester.id), [semester.id]);
  const byWeek = useMemo(() => new Map((progress ?? []).map((p) => [p.weekStart, p])), [progress]);
  const weeks = useMemo(() => (progress && progress.length >= semWeeks.length ? progress.map((p) => p.weekStart) : semWeeks), [progress, semWeeks]);
  const studyWeeks = useMemo(() => (progress ?? []).filter((p) => p.study).map((p) => p.weekStart), [progress]);
  /** "Week 3" in the semester, "Study week 2" after it. */
  const weekLabel = (w: ISODate) => {
    const i = semWeeks.indexOf(w);
    return i >= 0 ? `Week ${i + 1}` : `Study week ${studyWeeks.indexOf(w) + 1}`;
  };
  const index = weeks.indexOf(weekStart);
  const thisWeek = startOfWeek(todayISO(useNow()));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const show = () => {
    setActive(Math.max(0, index));
    setOpen(true);
  };
  const choose = (w: ISODate) => {
    setOpen(false);
    onChange(w);
  };

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const close = () => setOpen(false);
    window.addEventListener('mousedown', down);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('mousedown', down);
      window.removeEventListener('blur', close);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  // Keep the highlighted week in view (also centres the selected week when opening).
  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  // While open, the keys drive the list instead of the timetable's week shortcuts.
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        show();
      }
      return;
    }
    const handled = ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' ', 'Escape', 'Tab'].includes(e.key);
    if (!handled) return;
    if (e.key !== 'Tab') e.preventDefault();
    e.stopPropagation();
    if (e.key === 'ArrowDown') setActive((a) => Math.min(weeks.length - 1, a + 1));
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1));
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(weeks.length - 1);
    else if (e.key === 'Enter' || e.key === ' ') choose(weeks[active]);
    else setOpen(false);
  };

  return (
    <div className="week-picker" ref={ref}>
      <button
        className="input compact week-picker-btn"
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        title="Jump to semester week"
      >
        {/* The date part is dropped in a narrow timetable header (.wp-date). */}
        <span className="wp-label cap-trim">
          {index >= 0 ? (
            <>
              {weekLabel(weekStart)}
              <span className="wp-date"> · {formatDate(weekStart)}</span>
            </>
          ) : (
            'Jump to week…'
          )}
        </span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="week-list" role="listbox" ref={listRef}>
          {weeks.map((w, i) => {
            const p = byWeek.get(w);
            const after = w > semester.endDate;
            const status = p ? weekStatus(p) : null;
            return (
              <div
                key={w}
                role="option"
                aria-selected={w === weekStart}
                aria-current={w === thisWeek ? 'date' : undefined}
                className={`week-option ${w === weekStart ? 'selected' : ''} ${w === thisWeek ? 'current' : ''} ${i === active ? 'active' : ''} ${after ? 'study-week' : ''} ${after && i > 0 && weeks[i - 1] <= semester.endDate ? 'study-first' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(w)}
                title={statusTitle(p)}
              >
                <span>
                  {weekLabel(w)} · {formatDate(w)}
                  {p && p.breaks.length > 0 && <span className="week-break"> · {p.breaks.join(', ')}</span>}
                  {p?.study && !after && <span className="week-study"> · Exam study</span>}
                </span>
                <span className={`week-status ${status ? `status-${status}` : ''}`}>{status && <StatusIcon status={status} size={14} />}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
