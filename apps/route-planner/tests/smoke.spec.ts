import { expect, test } from '@playwright/test';

import { tool } from '../tool.config';

/** The landing page loads on a phone with its metadata, the tool and the Naples AI footer. */
test('landing page loads with metadata, the tool and footer', async ({ page }) => {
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
  // No PostHog key: variant A, the control.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fewer miles. More jobs.');
  await expect(page.getByText(tool.lede)).toBeVisible();
  await expect(page.getByRole('contentinfo')).toContainText('Naples AI');
});

test('the tool is above the fold on a phone', async ({ page }) => {
  await page.goto('/');
  const viewport = page.viewportSize()!;
  const firstStop = await page.getByLabel('Stop 1', { exact: true }).boundingBox();
  expect(firstStop!.y + firstStop!.height).toBeLessThanOrEqual(viewport.height);
});

test('open graph image renders', async ({ request }) => {
  const res = await request.get('/opengraph-image');
  expect(res.ok()).toBe(true);
  expect(res.headers()['content-type']).toContain('image/png');
});

test('privacy page says where addresses go', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy', level: 1 })).toBeVisible();
  await expect(page.getByText(/OpenStreetMap \(Nominatim\)/)).toBeVisible();
  await expect(page.getByText(/never include addresses/)).toBeVisible();
  await expect(
    page.getByText(
      'Our usage analytics (PostHog) keeps an anonymous visitor ID on your phone so we can count return visits. It never includes your addresses.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Map data © OpenStreetMap contributors' }),
  ).toBeVisible();
});
