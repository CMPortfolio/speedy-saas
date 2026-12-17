'use client';

import { useEffect, useRef, useState } from 'react';

import { Alert } from '@speedy/ui/alert';
import { Button, buttonClasses } from '@speedy/ui/button';
import { Card } from '@speedy/ui/card';
import { Input } from '@speedy/ui/input';

import type { Capture } from '@/components/analytics';
import { buildMapsUrl } from '@/features/route/maps-url';
import { routeText } from '@/features/route/route-text';
import { computeSavings, DEFAULT_GAS, formatDuration, formatMiles } from '@/features/route/savings';

import type { PlanView } from './use-planner';

interface Stop {
  label: string;
  name?: string;
  leg?: { seconds: number; meters: number };
  isStart: boolean;
  isReturn: boolean;
}

function stopsOf(plan: PlanView): Stop[] {
  const { order, legs } = plan.data;
  return order.map((point, i) => {
    const label = plan.labels[point] ?? { address: '' };
    const isReturn = i > 0 && point === 0;
    const stop: Stop = {
      label: isReturn ? 'Back to start' : label.address,
      isStart: i === 0,
      isReturn,
    };
    if (label.name && !isReturn) stop.name = label.name;
    const leg = i > 0 ? legs[i - 1] : undefined;
    if (leg) stop.leg = leg;
    return stop;
  });
}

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
  const stops = stopsOf(plan);
  const savings = computeSavings(data.totals, data.typedTotals, {
    mpg: toNumber(mpg),
    pricePerGallon: toNumber(price),
  });
  const maps = buildMapsUrl(data.order.map((p) => data.resolved[p]?.address ?? ''));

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

      <ol className="space-y-3" aria-label="Fastest order">
        {stops.map((stop, i) => (
          <li key={`${i}-${stop.label}`} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-deep"
            >
              {stop.isStart || stop.isReturn ? 'S' : i}
            </span>
            <div className="min-w-0">
              {stop.name && <p className="font-medium text-ink">{stop.name}</p>}
              <p className="break-words text-ink">
                {stop.isStart ? `Start: ${stop.label}` : stop.label}
              </p>
              {stop.leg && (
                <p className="text-sm text-muted">
                  {formatDuration(stop.leg.seconds)} · {formatMiles(stop.leg.meters)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>

      <p className="text-lg text-ink" data-testid="totals">
        Total: {formatDuration(data.totals.seconds)} · {formatMiles(data.totals.meters)}
        {data.estimated && ' (estimated)'}
      </p>
      {data.estimated && (
        <Alert tone="warning">
          Road times weren’t available, so these are estimated from straight-line distance.
        </Alert>
      )}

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
        <GasMath mpg={mpg} price={price} onMpg={setMpg} onPrice={setPrice} />
      </div>

      <div className="flex flex-col gap-3">
        <a
          href={maps.url}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="open-maps"
          onClick={() => capture('maps_opened', { count: plan.stopCount })}
          className={buttonClasses({ size: 'lg', fullWidth: true })}
        >
          Open in Google Maps
        </a>
        {maps.endsEarly && (
          <p className="text-sm text-muted">
            Google Maps takes 9 stops in between, so the link ends at your last stop. Head back to
            the start from there.
          </p>
        )}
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
    </Card>
  );
}
