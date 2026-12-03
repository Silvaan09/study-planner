import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { hourLabel, moveHandle, type DayHours } from '../timetableHours';

type Handle = 'start' | 'end';

const MARKS = [0, 6, 12, 18, 24];
const HANDLE_LABEL: Record<Handle, string> = { start: 'Start of the day', end: 'End of the day' };

const pct = (hour: number) => (hour / 24) * 100;

/**
 * Two handles on one track from 00:00 to 24:00 that snap to whole hours (Settings → Timetable). Pressing the track
 * moves the nearer handle there and keeps dragging it; arrow keys move a focused handle by an hour, Page Up/Down by
 * three, Home/End to the ends. The range never gets shorter than `MIN_HOURS` (`moveHandle`).
 */
export function HourRangeSlider({ value, onChange }: { value: DayHours; onChange: (hours: DayHours) => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const handleRefs = useRef<Record<Handle, HTMLSpanElement | null>>({ start: null, end: null });
  const [dragging, setDragging] = useState<Handle | null>(null);

  const hourAt = (clientX: number) => {
    const r = trackRef.current!.getBoundingClientRect();
    return ((clientX - r.left) / r.width) * 24;
  };
  const move = (handle: Handle, hour: number) => {
    const next = moveHandle(value, handle, hour);
    if (next.start !== value.start || next.end !== value.end) onChange(next);
  };

  const onPointerDown = (ev: PointerEvent<HTMLDivElement>) => {
    if (ev.button !== 0) return;
    ev.preventDefault(); // no text selection; focus goes to the handle below instead
    const hour = hourAt(ev.clientX);
    const handle: Handle = Math.abs(hour - value.start) <= Math.abs(hour - value.end) ? 'start' : 'end';
    ev.currentTarget.setPointerCapture(ev.pointerId);
    setDragging(handle);
    handleRefs.current[handle]?.focus();
    move(handle, hour);
  };
  const onPointerMove = (ev: PointerEvent<HTMLDivElement>) => {
    if (dragging) move(dragging, hourAt(ev.clientX));
  };

  const onKeyDown = (handle: Handle) => (ev: KeyboardEvent<HTMLSpanElement>) => {
    const at = value[handle];
    const to: Record<string, number> = {
      ArrowLeft: at - 1,
      ArrowDown: at - 1,
      ArrowRight: at + 1,
      ArrowUp: at + 1,
      PageDown: at - 3,
      PageUp: at + 3,
      Home: 0,
      End: 24,
    };
    if (!(ev.key in to)) return;
    ev.preventDefault();
    move(handle, to[ev.key]);
  };

  return (
    <div className="hour-range">
      <div
        ref={trackRef}
        className={`hr-track ${dragging ? 'dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => setDragging(null)}
        onLostPointerCapture={() => setDragging(null)}
      >
        <span className="hr-rail" />
        <span className="hr-fill" style={{ left: `${pct(value.start)}%`, right: `${100 - pct(value.end)}%` }} />
        {(['start', 'end'] as const).map((h) => (
          <span
            key={h}
            ref={(el) => {
              handleRefs.current[h] = el;
            }}
            className={`hr-handle ${dragging === h ? 'active' : ''}`}
            style={{ left: `${pct(value[h])}%` }}
            role="slider"
            tabIndex={0}
            aria-label={HANDLE_LABEL[h]}
            aria-valuemin={0}
            aria-valuemax={24}
            aria-valuenow={value[h]}
            aria-valuetext={hourLabel(value[h])}
            onKeyDown={onKeyDown(h)}
          />
        ))}
      </div>
      <div className="hr-marks" aria-hidden>
        {MARKS.map((m) => (
          <span key={m} style={{ left: `${pct(m)}%` }}>
            {String(m).padStart(2, '0')}
          </span>
        ))}
      </div>
    </div>
  );
}
