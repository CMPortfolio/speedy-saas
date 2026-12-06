import path from 'node:path';

import { devices, expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const fixture = (name: string) => path.join(import.meta.dirname, 'fixtures', name);

/**
 * The real one-moment flow on a phone viewport, against a local Supabase stack (no mocks), with
 * no account: create a job, upload a before and an after photo, text the link (the email prompt
 * shows only after that, and leaving an email stores a lead), then open the share link in a fresh
 * browser context with no session and see both photos. Needs the Supabase env vars. Locally it
 * is skipped when they are missing; in CI it is never skipped, so a missing stack fails loudly.
 */
test.skip(
  !process.env.CI &&
    (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL),
  'needs a Supabase stack (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)',
);

test('a tech sends before and after photos and the customer sees both', async ({
  page,
  browser,
  baseURL,
}) => {
  // Opening Messages is the phone's job: stop the sms: navigation, keep the page's own click.
  await page.addInitScript(() => {
    window.addEventListener(
      'click',
      (e) => {
        const a = (e.target as Element | null)?.closest?.('a[href^="sms:"]');
        if (a) e.preventDefault();
      },
      true,
    );
  });
  await page.goto('/');
  await page.getByTestId('start').click();
  await page.getByLabel('Job name (optional)').fill('Johnson water heater');
  await page.getByLabel('Your business name').fill('Gulf Coast Plumbing');
  await page.getByTestId('details-next').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Before photos');

  await page.getByTestId('before-camera').setInputFiles(fixture('before.png'));
  await expect(page.getByText('1 of 6 before photos')).toBeVisible();
  await expect(page.getByTestId('before-next')).toBeEnabled();
  await page.getByTestId('before-next').click();

  await page.getByTestId('after-camera').setInputFiles(fixture('after.png'));
  await expect(page.getByText('1 of 6 after photos')).toBeVisible();
  await expect(page.getByTestId('after-next')).toBeEnabled();
  await page.getByTestId('after-next').click();

  await page
    .getByLabel('A note for the customer (optional)')
    .fill('New heater, tested and running.');
  await page.getByTestId('note-next').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Send it to the customer');
  await expect(page.getByText('1 before and 1 after photos are ready')).toBeVisible();

  const shareUrl = await page.getByTestId('share-url').inputValue();
  const slug = new URL(shareUrl).pathname;
  expect(slug).toMatch(/^\/j\/[A-Za-z0-9_-]{16,}$/);
  const pin = ((await page.getByTestId('share-pin').textContent()) ?? '').replace(/\D/g, '');
  expect(pin).toMatch(/^\d{4}$/);

  // The email prompt waits until the link has gone to the customer.
  await expect(page.getByTestId('email-prompt')).toHaveCount(0);
  await page.getByTestId('text-link').click();
  const prompt = page.getByTestId('email-prompt');
  await expect(prompt).toContainText('Want us to tell you when we build the next free tool?');
  const email = `e2e-lead-${Date.now()}@resend.dev`;
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  try {
    await prompt.getByLabel('Your email').fill(email);
    await prompt.getByRole('button', { name: 'Tell me' }).click();
    await expect(page.getByTestId('email-prompt-thanks')).toBeVisible();
    const { data } = await admin.from('email_leads').select('tool_slug').eq('email', email);
    expect(data).toEqual([{ tool_slug: 'job-photos' }]);
  } finally {
    await admin.from('email_leads').delete().eq('email', email);
  }

  // The customer: a brand new context, no cookies, no storage, no session.
  const { defaultBrowserType: _, ...phone } = devices['iPhone 13'];
  const customer = await browser.newContext(phone);
  try {
    const view = await customer.newPage();
    await view.goto(new URL(slug, baseURL).toString());
    // The PIN gate shows first: business name only, no photos, no note.
    await expect(view.getByTestId('pin-gate')).toBeVisible();
    await expect(view.getByRole('heading', { level: 1 })).toHaveText('Gulf Coast Plumbing');
    await expect(view.getByText('New heater, tested and running.')).toHaveCount(0);
    await view.getByLabel('PIN').fill(pin === '0000' ? '1111' : '0000');
    await view.getByRole('button', { name: 'See the photos' }).click();
    await expect(view.getByText('That PIN is not right.')).toBeVisible();
    await view.getByLabel('PIN').fill(pin);
    await view.getByRole('button', { name: 'See the photos' }).click();
    await expect(view.getByRole('heading', { level: 1 })).toHaveText('Gulf Coast Plumbing');
    await expect(view.getByText('Johnson water heater')).toBeVisible();
    await expect(view.getByText('New heater, tested and running.')).toBeVisible();
    for (const alt of ['Before photo 1', 'After photo 1']) {
      const img = view.getByAltText(alt);
      await expect(img).toBeVisible();
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
        .toBe(true);
    }
    // The only cookie is the unlock for this one link.
    const jar = await customer.cookies();
    expect(jar.map((c) => c.name)).toEqual([`jp_pin_${slug.slice(3)}`]);
    expect(jar[0]?.httpOnly).toBe(true);
    expect(jar[0]?.value).not.toContain(pin);
  } finally {
    await customer.close();
  }
});
