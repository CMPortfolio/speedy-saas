import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

/**
 * The one moment, on a phone: an owner signs in, saves their business name and text, misses a
 * call, pastes the number and taps once: Messages opens on their own phone with the caller's
 * number and the saved text. Nothing is sent by us (texts go from the owner's phone).
 *
 * Needs the local Supabase stack: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the
 * environment (never in the repo).
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const digits = String(Math.floor(Math.random() * 9000) + 1000);
const CALLER = `+1239561${digits}`;
const CALLER_TYPED = `(239) 561-${digits}`;
const CALLER_SHOWN = `(239) 561-${digits}`;
const email = `e2e-${Date.now()}-${digits}@resend.dev`;

const admin = createClient(url ?? 'http://127.0.0.1', serviceKey ?? 'x', {
  auth: { persistSession: false, autoRefreshToken: false },
});
let userId = '';

test.afterAll(async () => {
  if (userId) await admin.auth.admin.deleteUser(userId);
});

test('set up, miss a call, text the caller back from the owner phone', async ({ page }) => {
  if (!url || !serviceKey) {
    // CI must never pass by skipping the one-moment test.
    if (process.env.CI)
      throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
    test.skip(true, 'needs the local Supabase stack in the environment');
  }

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

  // Sign in with a magic link made by the admin API (no email is sent).
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  userId = created.data.user?.id ?? '';
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  const hashed = link.data.properties?.hashed_token ?? '';
  expect(hashed).not.toBe('');
  await page.goto(`/auth/callback?token_hash=${hashed}&type=magiclink&next=/setup`);
  await expect(page).toHaveURL(/\/setup$/);

  // Setup: the preview follows what is typed, with no provider opt-out line.
  await page.getByLabel('Business name').fill('Gulf Coast Plumbing');
  await page.getByLabel('Your cell number').fill('(239) 555-0101');
  const preview = page.getByTestId('preview-text').first();
  await expect(preview).toContainText('Hi, this is Gulf Coast Plumbing.');
  await page
    .getByLabel('Text callers get when you miss them')
    .fill('Gulf Coast Plumbing here. Sorry we missed you. What do you need?');
  await expect(preview).toHaveText(
    'Gulf Coast Plumbing here. Sorry we missed you. What do you need?',
  );
  await page.getByRole('button', { name: 'Save and continue' }).click();
  await expect(page.getByTestId('setup-saved')).toBeVisible();

  // The text-back panel is the main screen once the text is saved.
  await page.reload();
  const panel = page.getByTestId('text-back-panel');
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId('text-from-phone')).toHaveCount(0);

  // A bad number gets a plain message and no button.
  await panel.getByLabel('Number you missed').fill('12345');
  await expect(panel).toContainText('Enter a 10-digit US number.');
  await expect(panel.getByTestId('text-from-phone')).toHaveCount(0);

  // The real number: one tap opens Messages with the caller and the saved text.
  await panel.getByLabel('Number you missed').fill(CALLER_TYPED);
  const button = panel.getByTestId('text-from-phone');
  await expect(button).toHaveText(`Text ${CALLER_SHOWN} back`);
  const href = (await button.getAttribute('href')) ?? '';
  expect(href.startsWith(`sms:${CALLER}?&body=`)).toBe(true);
  expect(decodeURIComponent(href.split('body=')[1] ?? '')).toBe(
    'Gulf Coast Plumbing here. Sorry we missed you. What do you need?',
  );
  await button.click();

  // The number is kept on this phone so the owner can text it again.
  const recent = panel.getByRole('list', { name: 'Texted back' });
  await expect(recent).toContainText(CALLER_SHOWN);
  await page.reload();
  await expect(page.getByRole('list', { name: 'Texted back' })).toContainText(CALLER_SHOWN);
});
