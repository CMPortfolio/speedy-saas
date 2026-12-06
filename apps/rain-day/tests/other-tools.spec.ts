import { expect, test, type Page } from '@playwright/test';

import { selectSpeedyTools, websiteEntry } from '@speedy/registry/select';
import { TOOLS } from '@speedy/registry/tools';

import { tool } from '../tool.config';

import { createOwner, deleteOwner, hasSupabase, signIn, type TestOwner } from './e2e-helpers';

/**
 * The "Is this a problem you face?" panel shows on the owner's tool screens (here: the
 * customers screen, signed in), never on sign-in or a 404. It lists the other live Speedy SaaS
 * tools from packages/registry, so expectations come from the registry, not a fixed count. The
 * signed-in checks need the local Supabase stack (see e2e-helpers); CI never skips them.
 */
const PANEL = 'Is this a problem you face?';
const others = selectSpeedyTools(TOOLS, tool.slug);
const site = websiteEntry(TOOLS);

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
  await page.goto('/customers');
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
  test.skip(
    !hasSupabase && !process.env.CI,
    'Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (local Supabase).',
  );

  const owners: TestOwner[] = [];
  test.afterAll(async ({ request }) => {
    for (const owner of owners) await deleteOwner(request, owner.id);
  });

  async function signedIn(page: Page, request: Parameters<typeof createOwner>[0]) {
    const owner = await createOwner(request);
    owners.push(owner);
    await signIn(page, owner, '/customers');
    await expect(page).toHaveURL(/\/customers$/);
  }

  test('panel shows below the customers screen', async ({ page, request }) => {
    await signedIn(page, request);
    await expectPanel(page);
  });

  test('a rain day or customer that does not exist is a 404 with one page frame', async ({
    page,
    request,
  }) => {
    await signedIn(page, request);
    for (const path of [
      `/rain-day/${crypto.randomUUID()}`,
      `/customers/${crypto.randomUUID()}/edit`,
    ]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(404);
      await expect(page.getByRole('heading', { name: 'This page is not here' })).toBeVisible();
      await expectOneFrame(page);
    }
  });

  test.describe('wide screen', () => {
    test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

    test('main lines up with the header and the panel sits below it', async ({ page, request }) => {
      await signedIn(page, request);
      const header = await page.locator('header > div').first().boundingBox();
      const main = await page.getByRole('main').boundingBox();
      expect(Math.abs((main?.x ?? -1) - (header?.x ?? -2))).toBeLessThan(1);
      expect(Math.abs((main?.width ?? -1) - (header?.width ?? -2))).toBeLessThan(1);
      await expectPanel(page);
    });
  });
});
