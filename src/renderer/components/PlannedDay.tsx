import { formatDate, type ISODate } from '../../shared/dates';
import { daysLate, type Exercise } from '../../shared/types';

/** "N days late" */
export function lateLabel(days: number): string {
  return `${days} day${days === 1 ? '' : 's'} late`;
}

/** A planned day ("Thu 1 Oct"); after the deadline (a late session) in amber with how late it is. */
export function PlannedDay({ exercise, date }: { exercise: Pick<Exercise, 'deadlineDate'>; date: ISODate }) {
  const late = daysLate(exercise, date);
  const text = formatDate(date, { weekday: true });
  return late > 0 ? (
    <span className="late-text">
      {text} ({lateLabel(late)})
    </span>
  ) : (
    <>{text}</>
  );
}
