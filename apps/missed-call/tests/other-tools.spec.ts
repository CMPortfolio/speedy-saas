import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { selectSpeedyTools, websiteEntry } from '@speedy/registry/select';
import { TOOLS } from '@speedy/registry/tools';

import { tool } from '../tool.config';

/**
 * The "Is this a problem you face?" panel shows on the owner's tool screens (here: the calls
 * screen, signed in), never on sign-in or a 404. It lists the other live Speedy SaaS tools from
 * packages/registry, so expectations come from the registry, not a fixed count. The signed-in
 * checks need the local Supabase stack, like the one-moment test; CI never skips them.
 */
const PANEL = 'Is this a problem you face?';
const others = selectSpeedyTools(TOOLS, tool.slug);
const site = websiteEntry(TOOLS);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasSupabase = Boolean(url && serviceKey);
const admin = createClient(url ?? 'http://127.0.0.1', serviceKey ?? 'x', {
  auth: { persistSession: false, autoRefreshToken: false },
});
const userIds: string[] = [];

test.afterAll(async () => {
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

/** Sign in with a magic link made by the admin API (no email is sent). */
async function signIn(page: Page, next: string) {
  const email = `e2e-panel-${crypto.randomUUID()}@resend.dev`;
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (created.data.user) userIds.push(created.data.user.id);
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  const hashed = link.data.properties?.hashed_token ?? '';
  expect(hashed).not.toBe('');
  await page.goto(`/auth/callback?token_hash=${hashed}&type=magiclink&next=${next}`);
  await expect(page).toHaveURL(new RegExp(`${next}$`));
}

/** One page frame: a single header, main and footer (no shell nested inside another). */
async function expectOneFrame(page: Page) {
  await expect(page.getByRole('banner')).toHaveCount(1);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('contentinfo')).toHaveCount(1);
  await expect(page.locator('#main')).toHaveCount(1);
}

async function expectPanel(page: Page) {
  const panel = page.getByRole('complementary', { name: PANEL });
  if (others.length === 0) {
    await expect(panel).toHaveCount(0);
    return;
  }
  await expect(panel).toBeVisible();
  for (const other of others) {
    await expect(panel.getByRole('link', { name: new RegExp(other.name) })).toHaveAttribute(
      'href',
      other.url,
    );
  }
  await expect(panel.getByRole('link', { name: `More from ${site.name}` })).toHaveAttribute(
    'href',
    site.url,
  );
  const mainBox = await page.getByRole('main').boundingBox();
  const panelBox = await panel.boundingBox();
  expect(panelBox?.y ?? 0).toBeGreaterThanOrEqual((mainBox?.y ?? 0) + (mainBox?.height ?? 0));
}

test('no panel on sign-in or a 404', async ({ page }) => {
  await page.goto('/calls');
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('complementary', { name: PANEL })).toHaveCount(0);

  const missing = await page.goto('/no-such-page');
  expect(missing?.status()).toBe(404);
  await expectOneFrame(page);
  await expect(page.getByRole('contentinfo')).toContainText('Naples AI');
  await expect(page.getByRole('complementary', { name: PANEL })).toHaveCount(0);
});

test.describe('signed in', () => {
  test.skip(!hasSupabase && !process.env.CI, 'needs the local Supabase stack in the environment');

  test('panel shows below the calls screen', async ({ page }) => {
    await signIn(page, '/calls');
    await expectPanel(page);
  });

  test.describe('wide screen', () => {
    test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

    test('main lines up with the header and the panel sits below it', async ({ page }) => {
      await signIn(page, '/calls');
      const header = await page.locator('header > div').first().boundingBox();
      const main = await page.getByRole('main').boundingBox();
      expect(Math.abs((main?.x ?? -1) - (header?.x ?? -2))).toBeLessThan(1);
      expect(Math.abs((main?.width ?? -1) - (header?.width ?? -2))).toBeLessThan(1);
      await expectPanel(page);
    });
  });
});
