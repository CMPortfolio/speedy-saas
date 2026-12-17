import { formatDuration } from '@/features/route/savings';
import { formatClock, type Schedule } from '@/features/route/schedule';

const minutes = (m: number) => formatDuration(m * 60);

/** "Done by 2:45 PM", the driving and job split, and the traffic disclaimer. */
export function DaySummary({ schedule }: { schedule: Schedule }) {
  const split =
    schedule.jobMinutes > 0
      ? `${minutes(schedule.drivingMinutes)} driving + ${minutes(schedule.jobMinutes)} on jobs`
      : `${minutes(schedule.drivingMinutes)} driving`;
  return (
    <section aria-label="Your day" className="space-y-1" data-testid="day-summary">
      <p className="text-2xl text-ink">
        {schedule.pastMidnight ? 'Runs past midnight' : `Done by ${formatClock(schedule.doneBy)}`}
      </p>
      <p className="text-ink-2">{split}</p>
      <p className="text-sm text-muted">
        Times use typical traffic. Google Maps adjusts for live traffic as you drive.
      </p>
    </section>
  );
}
