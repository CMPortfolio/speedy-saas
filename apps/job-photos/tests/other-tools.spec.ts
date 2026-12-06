import { expect, test, type Page } from '@playwright/test';

import { selectSpeedyTools, websiteEntry } from '@speedy/registry/select';
import { TOOLS } from '@speedy/registry/tools';

import { tool } from '../tool.config';

/**
 * The "Is this a problem you face?" panel shows on the owner's tool screens only. It lists the
 * other live Speedy SaaS tools from packages/registry, so expectations come from the registry,
 * not a fixed count. It never shows on what the owner's customer opens (the /j/ share link and
 * its PIN gate), on sign-in or on a 404.
 */
const PANEL = 'Is this a problem you face?';
const others = selectSpeedyTools(TOOLS, tool.slug);
const site = websiteEntry(TOOLS);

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

test('panel shows below the main content on the new-job screen and the landing page', async ({
  page,
}) => {
  await page.goto('/new');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('New job');
  await expectPanel(page);

  await page.goto('/');
  await expect(page.getByTestId('start')).toBeVisible();
  await expectPanel(page);
});

test('no panel on sign-in, a customer share link or a 404', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('complementary', { name: PANEL })).toHaveCount(0);

  // A malformed share slug is answered without the database, so this runs without Supabase.
  const share = await page.goto('/j/not-a-real-link');
  expect(share?.status()).toBe(404);
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('complementary', { name: PANEL })).toHaveCount(0);

  const missing = await page.goto('/no-such-page');
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('contentinfo')).toContainText('Naples AI');
  await expect(page.getByRole('complementary', { name: PANEL })).toHaveCount(0);
});

test.describe('wide screen', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('main lines up with the header and the panel sits below it', async ({ page }) => {
    await page.goto('/new');
    const header = await page.locator('header > div').first().boundingBox();
    const main = await page.getByRole('main').boundingBox();
    expect(Math.abs((main?.x ?? -1) - (header?.x ?? -2))).toBeLessThan(1);
    expect(Math.abs((main?.width ?? -1) - (header?.width ?? -2))).toBeLessThan(1);
    await expectPanel(page);
  });
});
