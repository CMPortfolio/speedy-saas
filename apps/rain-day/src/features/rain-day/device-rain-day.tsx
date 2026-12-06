'use client';

import Link from 'next/link';

import { formatUsPhone } from '@speedy/lib/phone';
import { EmailPrompt } from '@speedy/ui/email-prompt';
import { markCoreActionDone } from '@speedy/ui/lead-prompt';

import { useDeviceCustomers } from '@/hooks/use-device-customers';
import { weekdayName } from '@/lib/weekday';

import { tool } from '../../../tool.config';
import { DeviceCustomerForm } from './device-customer-form';
import { addDeviceCustomers, customersForDay, removeDeviceCustomer } from './device-customers';
import { RainDayForm } from './rain-day-form';
import { defaultTemplate } from './template';

export type DeviceRainDayProps = {
  from: string;
  to: string;
  today: string;
  day: number;
};

const SIGN_IN_HREF = '/sign-in?next=/customers/import';
const CUSTOMERS_ANCHOR = 'device-customers';

/**
 * A rain day with no account. Customers are typed or pasted into a list kept on this phone only;
 * the send list and the Text buttons are the same as for a signed-in owner. The email prompt
 * shows after the first customer is texted.
 */
export const DeviceRainDay = ({ from, to, today, day }: DeviceRainDayProps) => {
  const [customers, saveCustomers] = useDeviceCustomers();

  return (
    <div className="flex flex-col gap-8">
      <p
        className="rounded-brand bg-brand-soft px-4 py-3 text-sm text-ink"
        data-testid="device-only"
      >
        No account needed. Your customer list is saved on this phone only. Sign in later if you want
        it on every phone.
      </p>
      <RainDayForm
        from={from}
        to={to}
        today={today}
        day={day}
        customers={customersForDay(customers, day)}
        initialTemplate={defaultTemplate('')}
        customersHref={`#${CUSTOMERS_ANCHOR}`}
        onTexted={() => markCoreActionDone(tool.slug)}
      />
      <EmailPrompt toolSlug={tool.slug} signInHref={SIGN_IN_HREF} />
      <section
        id={CUSTOMERS_ANCHOR}
        aria-labelledby="device-customers-title"
        className="flex flex-col gap-4"
      >
        <h2 id="device-customers-title" className="text-lg font-semibold">
          Your customers on this phone ({customers.length})
        </h2>
        <DeviceCustomerForm
          key={day}
          defaultDay={day}
          existingPhones={customers.map((customer) => customer.phone)}
          onAdd={(added) => saveCustomers(addDeviceCustomers(customers, added))}
        />
        {customers.length > 0 ? (
          <ul aria-label="Customers on this phone" className="flex flex-col gap-2">
            {customers.map((customer) => (
              <li
                key={customer.id}
                className="flex items-center justify-between gap-2 rounded-brand border border-border bg-surface px-4 py-2"
              >
                <span className="text-sm text-ink">
                  {customer.name}{' '}
                  <span className="text-muted">
                    {formatUsPhone(customer.phone)} · {weekdayName(customer.day)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => saveCustomers(removeDeviceCustomer(customers, customer.id))}
                  className="min-h-tap px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
                  aria-label={`Remove ${customer.name}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-sm text-muted">
          Already have an account?{' '}
          <Link href="/customers" className="font-medium text-primary underline underline-offset-4">
            Your saved customers
          </Link>
        </p>
      </section>
    </div>
  );
};
