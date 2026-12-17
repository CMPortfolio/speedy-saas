'use client';

import { useEffect, useRef, useState } from 'react';

import { Alert } from '@speedy/ui/alert';
import { Button } from '@speedy/ui/button';
import { Card } from '@speedy/ui/card';
import { Input } from '@speedy/ui/input';

import type { Capture } from '@/components/analytics';
import { OsmCredit } from '@/components/osm-credit';
import { buildMapsUrl } from '@/features/route/maps-url';
import { routeText } from '@/features/route/route-text';
import { computeSavings, DEFAULT_GAS, formatDuration, formatMiles } from '@/features/route/savings';
import { oneMoreJob } from '@/features/route/schedule';

import { MapsLinks } from './maps-links';
import { DaySummary } from './day-summary';
import { OrderedStops, orderedStops } from './ordered-stops';
import { scheduleFor, type PlanView } from './use-plan-request';

const toNumber = (v: string) => (v.trim() === '' ? NaN : Number(v));

function GasMath({
  mpg,
  price,
  onMpg,
  onPrice,
}: Record<'mpg' | 'price', string> & Record<'onMpg' | 'onPrice', (v: string) => void>) {
  return (
    <details className="text-sm">
      <summary className="flex min-h-tap cursor-pointer items-center font-medium text-primary">
        Gas math
      </summary>
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Input
          label="Miles per gallon"
          inputMode="decimal"
          value={mpg}
          onChange={(e) => onMpg(e.target.value)}
        />
        <Input
          label="Price per gallon ($)"
          inputMode="decimal"
          value={price}
          onChange={(e) => onPrice(e.target.value)}
        />
      </div>
    </details>
  );
}

export function PlanResult({ plan, capture }: { plan: PlanView; capture: Capture }) {
  const [mpg, setMpg] = useState(String(DEFAULT_GAS.mpg));
  const [price, setPrice] = useState(DEFAULT_GAS.pricePerGallon.toFixed(2));
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [plan]);

  const { data } = plan;
  const schedule = scheduleFor(plan);
  const stops = orderedStops(plan, schedule);
  const savings = computeSavings(data.totals, data.typedTotals, {
    mpg: toNumber(mpg),
    pricePerGallon: toNumber(price),
  });
  const extraJob = oneMoreJob(
    savings.minutesSaved,
    plan.labels.map((l) => l.minutes),
  );
  const points = data.order.map((p) => data.resolved[p]?.address ?? '');
  const maps = buildMapsUrl(points);

  const copy = async () => {
    const text = routeText({
      stops: stops.map((s) => (s.leg ? { label: s.label, leg: s.leg } : { label: s.label })),
      totals: data.totals,
      estimated: data.estimated,
      mapsUrl: maps.url,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied('done');
      capture('route_copied');
    } catch {
      setCopied('failed');
    }
  };

  return (
    <Card accent className="space-y-5" data-testid="plan-result">
      <h2 ref={heading} tabIndex={-1} className="scroll-mt-24 text-3xl text-ink outline-none">
        Fastest order
      </h2>

      <OrderedStops stops={stops} />

      <p className="text-lg text-ink" data-testid="totals">
        Total: {formatDuration(data.totals.seconds)} · {formatMiles(data.totals.meters)}
        {data.estimated && ' (estimated)'}
      </p>
      {data.estimated && (
        <Alert tone="warning">
          Road times weren’t available, so these are estimated from straight-line distance.
        </Alert>
      )}

      <DaySummary schedule={schedule} legCount={data.legs.length} estimated={data.estimated} />

      <div data-testid="savings">
        {savings.alreadyFastest ? (
          <p className="text-ink">Your order was already the fastest.</p>
        ) : (
          <p className="text-ink">
            You save <strong>{savings.minutesSaved} min</strong> and{' '}
            <strong>{savings.milesSaved} mi</strong> against the order you typed, about{' '}
            <strong>${savings.gasSavedUsd.toFixed(2)}</strong> in gas.
          </p>
        )}
        {extraJob !== null && !savings.alreadyFastest && (
          <p className="text-ink" data-testid="one-more-job">
            That’s enough time for one more {extraJob}-minute job.
          </p>
        )}
        <GasMath mpg={mpg} price={price} onMpg={setMpg} onPrice={setPrice} />
      </div>

      <div className="flex flex-col gap-3">
        <MapsLinks points={points} stopCount={plan.stopCount} capture={capture} />
        <Button variant="secondary" size="lg" fullWidth onClick={copy}>
          Copy route
        </Button>
        {copied === 'done' && (
          <p role="status" className="text-sm text-success">
            Copied.
          </p>
        )}
        {copied === 'failed' && (
          <p role="status" className="text-sm text-muted">
            Copy didn’t work on this phone. Press and hold the list to copy it.
          </p>
        )}
      </div>
      <OsmCredit />
    </Card>
  );
}
