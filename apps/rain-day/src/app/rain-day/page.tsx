import type { Metadata } from 'next';

import { createServerSupabase } from '@speedy/auth/server';
import { getOptionalUser } from '@speedy/auth/user';
import { getProfile } from '@speedy/db/core';

import { DeviceRainDay } from '@/features/rain-day/device-rain-day';
import { skipReason } from '@/features/rain-day/plan';
import { listCustomersForDay, listOptedOutPhones } from '@/features/rain-day/queries';
import { RainDayForm } from '@/features/rain-day/rain-day-form';
import { defaultTemplate } from '@/features/rain-day/template';
import { addDays, isIsoDate, todayInNewYork, weekdayOf } from '@/lib/dates';

export const metadata: Metadata = { title: 'Rain day' };

type Search = Promise<{ from?: string; to?: string }>;

const INTRO =
  "Pick the day that's off and the day you're moving to. Then text each customer from your own phone, one tap each.";

/**
 * The rain day. Signed in: customers come from the owner's saved list. Signed out: the same send
 * list, with customers kept on the phone only (never sent to us), so the tool works with no
 * account (CU-1dfc7p9y9j6). History, replies and practice stay behind sign-in.
 */
export default async function RainDayPage({ searchParams }: { searchParams: Search }) {
  const user = await getOptionalUser();
  const params = await searchParams;
  const today = todayInNewYork();
  const from = params.from && isIsoDate(params.from) ? params.from : today;
  const to = params.to && isIsoDate(params.to) ? params.to : addDays(from, 1);

  if (!user) {
    return (
      <section className="flex flex-col gap-6 py-4">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Rain day</h1>
          <p className="text-sm text-muted">{INTRO}</p>
        </header>
        <DeviceRainDay from={from} to={to} today={today} day={weekdayOf(from)} />
      </section>
    );
  }

  const supabase = await createServerSupabase();
  const [customers, profile, optedOut] = await Promise.all([
    listCustomersForDay(supabase, weekdayOf(from)),
    getProfile(supabase, user.id),
    listOptedOutPhones(supabase),
  ]);

  return (
    <section className="flex flex-col gap-6 py-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Rain day</h1>
        <p className="text-sm text-muted">{INTRO}</p>
      </header>
      <RainDayForm
        from={from}
        to={to}
        today={today}
        day={weekdayOf(from)}
        customers={customers.map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          skip: skipReason(c, optedOut),
        }))}
        initialTemplate={defaultTemplate(profile?.business_name ?? '')}
      />
    </section>
  );
}
