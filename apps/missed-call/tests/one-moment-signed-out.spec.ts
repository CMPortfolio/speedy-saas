import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

/**
 * The one moment with no account, on a phone: one tap from the landing page, put in the
 * business name, paste the number, tap once and Messages opens. Only then does the email prompt
 * show. Nothing about the owner or the caller is sent to our server. Leaving an email stores a
 * lead (needs the local Supabase stack for that part).
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const digits = String(Math.floor(Math.random() * 9000) + 1000);
const CALLER_TYPED = `(239) 562-${digits}`;
const BUSINESS = 'Gulf Coast Plumbing';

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

const textBackOnce = async (page: Page): Promise<void> => {
  await page.goto('/');
  await page.getByTestId('start').click();
  await expect(page).toHaveURL(/\/setup$/);
  await page.getByLabel('Business name').fill(BUSINESS);
  const panel = page.getByTestId('text-back-panel');
  await panel.getByLabel('Number you missed').fill(CALLER_TYPED);
  const button = panel.getByTestId('text-from-phone');
  expect(decodeURIComponent((await button.getAttribute('href')) ?? '')).toContain(
    `Hi, this is ${BUSINESS}.`,
  );
  await button.click();
};

test('signed out: start, text back a missed call, then the email prompt', async ({ page }) => {
  await stopSmsNavigation(page);
  const sentToServer: string[] = [];
  page.on('request', (request) => {
    sentToServer.push(`${request.url()} ${request.postData() ?? ''}`);
  });

  await page.goto('/');
  await page.getByTestId('start').click();
  await expect(page.getByTestId('device-only')).toContainText('saved on this phone only');
  await expect(page.getByTestId('email-prompt')).toHaveCount(0);

  await textBackOnce(page);

  const prompt = page.getByTestId('email-prompt');
  await expect(prompt).toBeVisible();
  await expect(prompt).toContainText('Want us to tell you when we build the next free tool?');
  await expect(prompt).toContainText('unsubscribe');
  await expect(page.getByRole('list', { name: 'Texted back' })).toContainText(digits);
  expect(
    sentToServer.filter((line) => line.includes(digits) || line.includes('Gulf Coast')),
  ).toEqual([]);

  await prompt.getByRole('button', { name: 'Not now' }).click();
  await expect(prompt).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('Business name')).toHaveValue(BUSINESS);
  await expect(page.getByTestId('email-prompt')).toHaveCount(0);
});

test('signed out: leaving an email stores a lead, no account', async ({ page }) => {
  if (!url || !serviceKey) {
    if (process.env.CI)
      throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
    test.skip(true, 'needs the local Supabase stack in the environment');
  }
  const admin = createClient(url ?? '', serviceKey ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = `e2e-lead-${Date.now()}-${digits}@resend.dev`;
  await stopSmsNavigation(page);

  try {
    await textBackOnce(page);
    const prompt = page.getByTestId('email-prompt');
    await prompt.getByLabel('Your email').fill(email);
    await prompt.getByRole('button', { name: 'Tell me' }).click();

    await expect(page.getByTestId('email-prompt-thanks')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Save my work to an account' })).toHaveAttribute(
      'href',
      '/sign-in?next=/setup',
    );
    const { data } = await admin.from('email_leads').select('tool_slug').eq('email', email);
    expect(data).toEqual([{ tool_slug: 'missed-call' }]);
    const users = await admin.auth.admin.listUsers();
    expect(users.data.users.some((user) => user.email === email)).toBe(false);
  } finally {
    await admin.from('email_leads').delete().eq('email', email);
  }
});
