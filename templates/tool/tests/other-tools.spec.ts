import { expect, test } from '@playwright/test';

/**
 * The "Is this a problem you face?" panel is inside the tool, not just on the landing page: it
 * shows on a working screen, sits below the main content on a phone, and links back to Naples AI.
 * It lists the other live tools in packages/registry, so it needs at least one other live tool.
 * Point `goto` at your tool's main working screen once it has one.
 */
test('other tools panel shows inside the tool, below the main content, with a link to Naples AI', async ({
  page,
}) => {
  await page.goto('/');

  const panel = page.getByRole('complementary', { name: 'Is this a problem you face?' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('link').first()).toBeVisible();
  await expect(panel.getByRole('link', { name: /More from Naples AI/ })).toHaveAttribute(
    'href',
    'https://naplesaiagency.com',
  );

  const mainBox = await page.getByRole('main').boundingBox();
  const panelBox = await panel.boundingBox();
  expect(panelBox?.y ?? 0).toBeGreaterThanOrEqual((mainBox?.y ?? 0) + (mainBox?.height ?? 0));
});
