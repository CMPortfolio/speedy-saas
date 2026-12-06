import { expect, test } from '@playwright/test';

import { tool } from '../tool.config';

/**
 * Smoke test every tool ships with: the landing page loads on a phone, carries its metadata,
 * shows the Start button and the Naples AI footer, Start opens the core action with no account,
 * and the email prompt only shows after the core action. Extend with the one-moment flow.
 */
test('landing page loads with metadata, start button and footer', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(new RegExp(tool.name));
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    new RegExp(tool.name),
  );
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    tool.description,
  );
  const start = page.getByTestId('start');
  await expect(start).toBeVisible();
  const box = await start.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  await expect(page.getByRole('contentinfo')).toContainText('Naples AI');
});

test('start opens the core action signed out; the email prompt follows the first use', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('start').click();
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByTestId('device-only')).toContainText('saved on this phone only');
  await expect(page.getByTestId('email-prompt')).toHaveCount(0);

  await page.getByTestId('core-action').click();

  const prompt = page.getByTestId('email-prompt');
  await expect(prompt).toBeVisible();
  await prompt.getByRole('button', { name: 'Not now' }).click();
  await page.reload();
  await expect(page.getByTestId('email-prompt')).toHaveCount(0);
});

test('open graph image renders', async ({ request }) => {
  const res = await request.get('/opengraph-image');
  expect(res.ok()).toBe(true);
  expect(res.headers()['content-type']).toContain('image/png');
});
