import type { CSSProperties, DragEvent } from 'react';
import { WEEKDAY_SHORT, weekday, type ISODate } from '../../shared/dates';
import { breakTitle, type Exercise, type Id, type Subject } from '../../shared/types';
import { planDaySummary, type PlanDay, type SubjectBacklog } from '../outstanding';
import { Calendar, Layers } from '../components/Icons';

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** One row per subject with something open: overdue / open / lectures to catch up on. A click focuses the subject. */
export function BacklogCard({ rows, focus, toggleFocus }: { rows: SubjectBacklog[]; focus: Subject | null; toggleFocus: (id: Id) => void }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  const width = (n: number) => `${(n / max) * 100}%`;
  return (
    <section className="card out-card">
      <header className="card-head">
        <Layers size={16} />
        <h2>Backlog by subject</h2>
      </header>
      {rows.length === 0 && <p className="card-empty">Nothing open in any subject.</p>}
      <div className="backlog-rows">
        {rows.map((r) => (
          <button
            key={r.subject.id}
            type="button"
            className={`backlog-row ${focus?.id === r.subject.id ? 'focused' : focus ? 'faded' : ''}`}
            style={{ '--c': r.subject.color } as CSSProperties}
            aria-pressed={focus?.id === r.subject.id}
            onClick={() => toggleFocus(r.subject.id)}
          >
            <span className="backlog-name">
              <span className="subject-dot" />
              <span className="cap-trim">{r.subject.name}</span>
            </span>
            <span className="backlog-bar" aria-hidden>
              <span className="overdue" style={{ width: width(r.overdue) }} />
              <span className="open" style={{ width: width(r.open) }} />
              <span className="lectures" style={{ width: width(r.lectures) }} />
            </span>
            <span className="backlog-total">{r.total}</span>
            <span className="backlog-detail">
              {[r.overdue > 0 && `${r.overdue} overdue`, r.open > 0 && `${r.open} open`, r.lectures > 0 && plural(r.lectures, 'lecture')].filter(Boolean).join(' · ')}
            </span>
          </button>
        ))}
      </div>
      {rows.length > 0 && (
        <div className="panel-legend">
          <span>
            <i className="overdue" />
            Overdue
          </span>
          <span>
            <i className="open" />
            Open
          </span>
          <span>
            <i className="lectures" />
            Lectures to catch up on
          </span>
        </div>
      )}
    </section>
  );
}

/** Handlers that make a day row take a dragged exercise (a new session that day). */
export type DayDropProps = (date: ISODate) => {
  onDragOver: (ev: DragEvent) => void;
  onDragLeave: (ev: DragEvent) => void;
  onDrop: (ev: DragEvent) => void;
};

/**
 * Today and the next days with what's on them (lectures as bars, sessions as dots in subject colours), as drop
 * targets for exercises dragged from the list. A click shows the day's week in the timetable.
 */
export function PlanItCard({
  days,
  today,
  dragged,
  overDay,
  dropProps,
  colorOf,
  dim,
  showDay,
}: {
  days: PlanDay[];
  today: ISODate;
  dragged: Exercise | null;
  overDay: ISODate | null;
  dropProps: DayDropProps;
  colorOf: (subjectId: Id) => string;
  dim: (subjectId: Id) => string;
  showDay: (date: ISODate) => void;
}) {
  return (
    <section className={`card out-card ${dragged ? 'dropping' : ''}`}>
      <header className="card-head">
        <Calendar size={16} />
        <h2>Plan it</h2>
      </header>
      <p className="plan-hint">Drag an exercise onto a day to plan a work session for it.</p>
      <div className="plan-days">
        {days.map((day, i) => {
          const over = dragged !== null && overDay === day.date;
          const taken = over && dragged.plannedDates.includes(day.date);
          return (
            <button
              key={day.date}
              type="button"
              className={`plan-day ${weekday(day.date) >= 6 ? 'weekend' : ''} ${day.date === today ? 'today' : ''} ${over ? (taken ? 'taken' : 'over') : ''}`}
              onClick={() => showDay(day.date)}
              {...dropProps(day.date)}
            >
              <span className="plan-dayname">
                <strong>
                  {WEEKDAY_SHORT[weekday(day.date) - 1]} {+day.date.slice(8)}
                </strong>
                {i < 2 && <small>{i === 0 ? 'Today' : 'Tomorrow'}</small>}
              </span>
              <span className="plan-dots" aria-hidden>
                {day.lectures.map((l) => (
                  <i key={`l${l.lectureId}`} className={`lec ${dim(l.subjectId)}`} style={{ '--c': colorOf(l.subjectId) } as CSSProperties} />
                ))}
                {day.sessions.map((e) => (
                  <i key={`e${e.id}`} className={dim(e.subjectId)} style={{ '--c': colorOf(e.subjectId) } as CSSProperties} />
                ))}
                {over && !taken && <i className="new" style={{ '--c': colorOf(dragged.subjectId) } as CSSProperties} />}
              </span>
              <span className="plan-meta">
                {day.break ? `${breakTitle(day.break)} · ` : ''}
                {planDaySummary(day)}
              </span>
              {over && <span className="plan-drop">{taken ? 'Already planned that day' : 'Plan a session here'}</span>}
            </button>
          );
        })}
      </div>
      <div className="panel-legend">
        <span>
          <i className="lec-key" />
          Lecture
        </span>
        <span>
          <i className="dot-key" />
          To do
        </span>
      </div>
    </section>
  );
}
