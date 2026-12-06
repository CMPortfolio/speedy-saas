import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { createOwner, deleteOwner, hasSupabase, signIn } from './e2e-helpers';

/**
 * The one moment with no account, on a phone: one tap from the landing page into a rain day,
 * add a customer whose usual day is today, tap Text and Messages opens with their own text.
 * Only then does the email prompt show. The customer's name and number never reach our server.
 */
const digits = String(Math.floor(Math.random() * 9000) + 1000);
const CUSTOMER = { name: 'Maria Lopez', typed: `(239) 563-${digits}`, e164: `+1239563${digits}` };

/** Opening Messages is the phone's job: stop the sms: navigation, keep the page's own click. */
const stopSmsNavigation = async (page: Page): Promise<void> => {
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
};

const textOneCustomer = async (page: Page): Promise<void> => {
  await page.goto('/');
  await page.getByTestId('start').click();
  await expect(page).toHaveURL(/\/rain-day$/);
  await page.getByLabel('Customer name').fill(CUSTOMER.name);
  await page.getByLabel('Their cell').fill(CUSTOMER.typed);
  await page.getByRole('button', { name: 'Add customer' }).click();
  const button = page.getByTestId('text-from-phone').first();
  await expect(button).toHaveText('Text Maria');
  const href = (await button.getAttribute('href')) ?? '';
  expect(href.startsWith(`sms:${CUSTOMER.e164}?&body=`)).toBe(true);
  expect(decodeURIComponent(href)).toContain('Hi Maria, the weather is wiping out our day');
  await button.click();
};

test('signed out: start, add a customer, text them, then the email prompt', async ({ page }) => {
  await stopSmsNavigation(page);
  const sentToServer: string[] = [];
  page.on('request', (request) => {
    sentToServer.push(`${request.url()} ${request.postData() ?? ''}`);
  });

  await page.goto('/');
  await page.getByTestId('start').click();
  await expect(page.getByTestId('device-only')).toContainText('saved on this phone only');
  await expect(page.getByTestId('email-prompt')).toHaveCount(0);

  await textOneCustomer(page);

  const prompt = page.getByTestId('email-prompt');
  await expect(prompt).toBeVisible();
  await expect(prompt).toContainText('Want us to tell you when we build the next free tool?');
  await expect(page.getByTestId('rain-day-customer').first()).toContainText('Texted');
  expect(sentToServer.filter((line) => line.includes(digits) || line.includes('Maria'))).toEqual(
    [],
  );

  await prompt.getByRole('button', { name: 'Not now' }).click();
  await expect(prompt).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('list', { name: 'Customers on this phone' })).toContainText(
    CUSTOMER.name,
  );
  await expect(page.getByTestId('email-prompt')).toHaveCount(0);
});

test('signed out: leaving an email stores a lead, no account', async ({ page }) => {
  test.skip(
    !hasSupabase && !process.env.CI,
    'Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (local Supabase).',
  );
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const email = `e2e-lead-${Date.now()}-${digits}@resend.dev`;
  await stopSmsNavigation(page);

  try {
    await textOneCustomer(page);
    const prompt = page.getByTestId('email-prompt');
    await prompt.getByLabel('Your email').fill(email);
    await prompt.getByRole('button', { name: 'Tell me' }).click();

    await expect(page.getByTestId('email-prompt-thanks')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Save my work to an account' })).toHaveAttribute(
      'href',
      '/sign-in?next=/customers/import',
    );
    const { data } = await admin.from('email_leads').select('tool_slug').eq('email', email);
    expect(data).toEqual([{ tool_slug: 'rain-day' }]);
  } finally {
    await admin.from('email_leads').delete().eq('email', email);
  }
});

test('later sign-in: the customers on this phone are offered on the import page', async ({
  page,
  request,
}) => {
  test.skip(
    !hasSupabase && !process.env.CI,
    'Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (local Supabase).',
  );
  await stopSmsNavigation(page);
  await textOneCustomer(page);
  const owner = await createOwner(request);

  try {
    await signIn(page, owner, '/customers/import');
    await expect(page).toHaveURL(/\/customers\/import$/);
    const offer = page.getByTestId('from-phone');
    await expect(offer).toContainText('1 customer saved on this phone');
    await offer.getByRole('button', { name: 'Use the customers on this phone' }).click();

    await expect(page.getByText('Will be imported: 1 customer')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Customers' })).toHaveCount(0);
  } finally {
    await deleteOwner(request, owner.id);
  }
});
