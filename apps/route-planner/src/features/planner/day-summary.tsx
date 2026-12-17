import { summaryLines, type Schedule } from '@/features/route/schedule';

interface DaySummaryProps {
  schedule: Schedule;
  legCount: number;
  estimated: boolean;
}

/** "Done by 2:45 PM", the driving and job split, and the traffic disclaimer. */
export function DaySummary({ schedule, legCount, estimated }: DaySummaryProps) {
  const lines = summaryLines(schedule, { legCount, estimated });
  return (
    <section aria-label="Your day" className="space-y-1" data-testid="day-summary">
      <p className="text-2xl text-ink">{lines.headline}</p>
      {lines.split && <p className="text-ink-2">{lines.split}</p>}
      <p className="text-sm text-muted">
        Times use typical traffic. Google Maps adjusts for live traffic as you drive.
      </p>
    </section>
  );
}
