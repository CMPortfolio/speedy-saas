'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useSyncExternalStore, useTransition } from 'react';

import { firstName, formatUsPhone } from '@speedy/lib/phone';
import { EmptyState } from '@speedy/ui/empty-state';
import { TextFromPhone } from '@speedy/ui/text-from-phone';

import { ButtonLink } from '@/components/button-link';
import { addDays, describeNewDay } from '@/lib/dates';
import { weekdayName } from '@/lib/weekday';

import { DatePickers } from './date-pickers';
import type { SkipReason } from './plan';
import { MessageField } from './message-field';
import { renderMessage } from './template';

export interface FormCustomer {
  id: string;
  name: string;
  phone: string;
  /** Set when this customer will be skipped. */
  skip: SkipReason | null;
}

export interface RainDayFormProps {
  from: string;
  to: string;
  today: string;
  /** Weekday number of `from`, so the list heading can say "Tuesday customers". */
  day: number;
  customers: FormCustomer[];
  initialTemplate: string;
  /** Where "Check your customers" goes when nobody is on the day. Default: /customers. */
  customersHref?: string;
  /** Called after the owner opens Messages (or copies the text) for a customer. */
  onTexted?: () => void;
}

const SKIP_NOTES: Record<SkipReason, string> = {
  opted_out: 'Asked not to get texts. Skipped.',
  non_us: 'Not a US number. Skipped.',
};

const CHANGED = 'rain-day:texted-changed';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/**
 * Which customers the owner already texted for this rain day, kept on this phone only. The
 * server has no localStorage, so it renders nobody as texted and the phone fills the ticks in.
 */
function useTexted(key: string) {
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const texted = useMemo<ReadonlySet<string>>(() => {
    try {
      return new Set(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set();
    }
  }, [raw]);
  function mark(id: string) {
    try {
      window.localStorage.setItem(key, JSON.stringify([...new Set(texted).add(id)]));
      window.dispatchEvent(new Event(CHANGED));
    } catch {
      // Private mode: the ticks just won't show.
    }
  }
  return [texted, mark] as const;
}

/**
 * Pick the day that's off and the new day, then text each customer from the owner's own phone.
 * Every "Text" button opens Messages with that customer's number and message filled in; the
 * owner taps send there and comes back for the next one. Nothing is sent by us.
 */
export function RainDayForm({
  from,
  to,
  today,
  day,
  customers,
  initialTemplate,
  customersHref = '/customers',
  onTexted,
}: RainDayFormProps) {
  const router = useRouter();
  const [navigating, startNavigation] = useTransition();
  const [template, setTemplate] = useState(initialTemplate);
  const [texted, markTexted] = useTexted(`rain-day:texted:${from}:${to}`);

  const newDay = describeNewDay(to, today);
  const toText = customers.filter((c) => !c.skip);
  const done = toText.filter((c) => texted.has(c.id)).length;
  const next = toText.find((c) => !texted.has(c.id));
  const dateError =
    from === to ? 'Pick a different day.' : to < today ? 'Pick today or later.' : undefined;
  const ready = !dateError && template.trim() !== '';

  function go(nextFrom: string, nextTo: string) {
    startNavigation(() => router.replace(`/rain-day?from=${nextFrom}&to=${nextTo}`));
  }

  const message = (c: FormCustomer) => renderMessage(template, { name: c.name, newDay });
  const first = (c: FormCustomer) => firstName(c.name) || c.name;
  const handleTexted = (id: string) => {
    markTexted(id);
    onTexted?.();
  };

  return (
    <div className="flex flex-col gap-6">
      <DatePickers
        from={from}
        to={to}
        today={today}
        error={dateError}
        onFrom={(value) =>
          // Keep "the day after" as the new day unless the owner picked something else.
          go(value, to === addDays(from, 1) ? addDays(value, 1) : to)
        }
        onTo={(value) => go(from, value)}
      />

      {customers.length === 0 ? (
        <EmptyState
          title={`Nobody is on ${weekdayName(day)}`}
          description="Customers show up here when their usual day matches the day that's off."
          action={<ButtonLink href={customersHref}>Check your customers</ButtonLink>}
        />
      ) : (
        <>
          <MessageField value={template} onChange={setTemplate} />

          <section aria-busy={navigating} className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">
              {weekdayName(day)} customers ({done} of {toText.length} texted)
            </h2>
            {ready && next ? (
              <div className="rounded-brand border border-primary bg-brand-soft p-4">
                <p className="mb-3 text-sm text-ink">
                  Next up: <strong>{next.name}</strong>. Tap send in Messages, then come back here.
                </p>
                <TextFromPhone
                  body={message(next)}
                  to={next.phone}
                  label={`Text ${first(next)}`}
                  onUse={() => handleTexted(next.id)}
                  fullWidth
                />
              </div>
            ) : null}
            {ready && !next && toText.length > 0 ? (
              <p
                role="status"
                className="rounded-brand border border-border bg-surface p-4 text-ink"
              >
                Everyone on {weekdayName(day)} has their text. Nice work.
              </p>
            ) : null}
            <ul aria-label="Customers to text" className="flex flex-col gap-2">
              {customers.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-col gap-2 rounded-brand border border-border bg-surface px-4 py-3"
                  data-testid="rain-day-customer"
                >
                  <span className="text-base font-medium text-ink">
                    {c.name}{' '}
                    <span className="text-sm font-normal text-muted">{formatUsPhone(c.phone)}</span>
                    {texted.has(c.id) ? (
                      <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-deep">
                        Texted
                      </span>
                    ) : null}
                  </span>
                  {c.skip ? (
                    <span className="text-sm text-muted">{SKIP_NOTES[c.skip]}</span>
                  ) : (
                    <>
                      <span className="text-sm text-muted">{message(c)}</span>
                      {ready ? (
                        <TextFromPhone
                          body={message(c)}
                          to={c.phone}
                          label={texted.has(c.id) ? `Text ${first(c)} again` : `Text ${first(c)}`}
                          variant="secondary"
                          onUse={() => handleTexted(c.id)}
                        />
                      ) : null}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
