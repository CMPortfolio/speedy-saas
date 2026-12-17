import { fileURLToPath } from 'node:url';

import { expect, test, type Page } from '@playwright/test';

/**
 * The one moment, on a phone, with fake providers (ROUTE_PROVIDERS=fake, set by
 * playwright.config.ts): type stops in a zig-zag order, get the fastest order, the savings and
 * a Google Maps link. Fake places: Naples shop, Bonita Springs job, Estero job, Cape Coral job,
 * Fort Myers job, south to north. Anything with "nowhere" is not found.
 */
const HUBSPOT = fileURLToPath(new URL('./fixtures/hubspot.csv', import.meta.url));

async function typeStops(page: Page, stops: string[]) {
  for (let i = 0; i < stops.length; i += 1) {
    if (i >= 3) await page.getByRole('button', { name: 'Add stop' }).click();
    await page.getByLabel(`Stop ${i + 1}`, { exact: true }).fill(stops[i]!);
  }
}

/** "8:25 AM" as minutes after midnight. */
function clock(text: string): number {
  const [, h, m, ampm] = /(\d{1,2}):(\d{2}) (AM|PM)/.exec(text)!;
  return ((Number(h) % 12) + (ampm === 'PM' ? 12 : 0)) * 60 + Number(m);
}

async function tapHeight(page: Page, name: string, role: 'button' | 'link' = 'button') {
  const box = await page.getByRole(role, { name }).boundingBox();
  return box?.height ?? 0;
}

test('zig-zag stops come back in the fastest order with savings and a Maps link', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await typeStops(page, [
    'Naples shop',
    'Fort Myers job',
    'Bonita Springs job',
    'Cape Coral job',
    'Estero job',
  ]);
  expect(await tapHeight(page, 'Find the fastest order')).toBeGreaterThanOrEqual(44);
  expect(await tapHeight(page, 'Remove stop 1')).toBeGreaterThanOrEqual(44);
  await page.getByRole('button', { name: 'Find the fastest order' }).click();

  const result = page.getByTestId('plan-result');
  await expect(result.getByRole('heading', { name: 'Fastest order' })).toBeVisible();
  const items = result.getByRole('list', { name: 'Fastest order' }).getByRole('listitem');
  await expect(items).toHaveCount(5);
  await expect(items.nth(0)).toContainText('Start: Naples shop');
  await expect(items.nth(1)).toContainText('Bonita Springs job');
  await expect(items.nth(2)).toContainText('Estero job');
  await expect(items.nth(3)).toContainText('Cape Coral job');
  await expect(items.nth(4)).toContainText('Fort Myers job');
  await expect(items.nth(1)).toContainText(/\d+ min drive · [\d.]+ mi/);

  await expect(result.getByTestId('totals')).toContainText(/Total: .*mi/);
  await expect(result.getByTestId('savings')).toContainText(/You save \d+ min and [\d.]+ mi/);
  await expect(result.getByTestId('savings')).toContainText(/\$\d+\.\d\d in gas/);

  // Gas math is editable: doubling the price doubles the dollars.
  const dollars = async () =>
    Number((await result.getByTestId('savings').innerText()).match(/\$(\d+\.\d\d)/)![1]);
  const before = await dollars();
  await result.getByText('Gas math').click();
  await result.getByLabel('Price per gallon ($)').fill('6.40');
  await expect.poll(dollars).toBeCloseTo(before * 2, 1);

  const maps = result.getByTestId('open-maps');
  const href = await maps.getAttribute('href');
  const url = new URL(href!);
  expect(`${url.origin}${url.pathname}`).toBe('https://www.google.com/maps/dir/');
  expect(url.searchParams.get('origin')).toBe('Naples shop');
  expect(url.searchParams.get('destination')).toBe('Fort Myers job');
  expect(url.searchParams.get('waypoints')).toBe('Bonita Springs job|Estero job|Cape Coral job');
  expect(url.searchParams.get('travelmode')).toBe('driving');
  expect((await maps.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(result.getByText('Works best in the Google Maps app.')).toBeVisible();
  // 3 waypoints fit a phone browser: no parts.
  await expect(result.getByTestId('maps-parts')).toHaveCount(0);
  await expect(result.getByTestId('found-as')).toHaveCount(0);
  await expect(
    result.getByRole('link', { name: 'Map data © OpenStreetMap contributors' }),
  ).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');

  await result.getByRole('button', { name: 'Copy route' }).click();
  await expect(result.getByText('Copied.')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('Fastest route');
  expect(copied).toContain('1. Bonita Springs job');

  await page.getByRole('button', { name: 'HVAC' }).click();
  await expect(page.getByText('Thanks.')).toBeVisible();
});

test('job length sets the schedule: leave times, done by, and the leaving time is remembered', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible();
  await page.getByLabel('Leaving at').fill('07:30');
  await typeStops(page, ['Naples shop', 'Bonita Springs job', 'Estero job']);
  const select = page.getByLabel('Time on site for stop 2');
  expect((await select.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await select.selectOption({ label: '45 min' });
  await page.getByRole('button', { name: 'Find the fastest order' }).click();

  const items = page.getByRole('list', { name: 'Fastest order' }).getByRole('listitem');
  await expect(items.nth(0).getByTestId('stop-times')).toHaveText('Leave 7:30 AM');
  // Bonita (stop 2, 45 min on site) is the first stop after the start.
  const bonita = items.nth(1).getByTestId('stop-times');
  await expect(bonita).toHaveText(/^Arrive \d{1,2}:\d{2} AM · leave \d{1,2}:\d{2} AM$/);
  const [arrive, leave] = (await bonita.innerText()).split('·');
  expect(clock(leave!) - clock(arrive!)).toBe(45);
  expect(clock(arrive!)).toBeGreaterThan(clock('7:30 AM'));
  // Estero has no time on site: arrive only.
  await expect(items.nth(2).getByTestId('stop-times')).toHaveText(/^Arrive \d{1,2}:\d{2} AM$/);

  const summary = page.getByTestId('day-summary');
  await expect(summary).toContainText(/Done by \d{1,2}:\d{2} (AM|PM)/);
  await expect(summary).toContainText(/driving \+ 45 min on jobs/);
  await expect(summary).toContainText(
    'Times use typical traffic. Google Maps adjusts for live traffic as you drive.',
  );
  const estero = await items.nth(2).getByTestId('stop-times').innerText();
  expect((await summary.innerText()).match(/Done by (\S+ (AM|PM))/)![1]).toBe(
    estero.replace('Arrive ', ''),
  );

  await page.reload();
  await expect(page.getByLabel('Leaving at')).toHaveValue('07:30');
});

test('a round trip ends with the time back at the start', async ({ page }) => {
  await page.goto('/');
  await typeStops(page, ['Naples shop', 'Estero job']);
  await page.getByLabel('Come back to start').check();
  await page.getByRole('button', { name: 'Find the fastest order' }).click();
  const items = page.getByRole('list', { name: 'Fastest order' }).getByRole('listitem');
  await expect(items.last().getByTestId('stop-times')).toHaveText(
    /^Back at start \d{1,2}:\d{2} (AM|PM)$/,
  );
});

test('a stop found as a different address says so under the stop', async ({ page }) => {
  await page.goto('/');
  await typeStops(page, ['HQ', 'Estero job']);
  await page.getByRole('button', { name: 'Find the fastest order' }).click();
  await expect(page.getByTestId('found-as')).toHaveText('Found as: Naples shop');
});

test('a typed order that is already best says so', async ({ page }) => {
  await page.goto('/');
  await typeStops(page, ['Naples shop', 'Bonita Springs job', 'Estero job']);
  await page.getByRole('button', { name: 'Find the fastest order' }).click();
  await expect(page.getByText('Your order was already the fastest.')).toBeVisible();
});

test('an address that cannot be found is flagged on its row; removing it lets the plan run', async ({
  page,
}) => {
  await page.goto('/');
  await typeStops(page, ['Naples shop', '1 Nowhere Lane', 'Estero job']);
  await page.getByRole('button', { name: 'Find the fastest order' }).click();
  await expect(
    page.getByText("We couldn't find this address. Check it and try again."),
  ).toBeVisible();
  await expect(page.getByLabel('Stop 2', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('plan-result')).toHaveCount(0);

  await page.getByRole('button', { name: 'Remove stop 2' }).click();
  await page.getByRole('button', { name: 'Find the fastest order' }).click();
  await expect(page.getByTestId('plan-result')).toBeVisible();
});

test('pasting more than 10 stops keeps 10 and says so; round trip comes back to start', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByText('Paste a list or upload a spreadsheet').click();
  const lines = Array.from({ length: 12 }, (_, i) => `${i + 1} Palm St`).join('\n');
  await page.getByLabel('Paste addresses, one per line').fill(lines);
  await page.getByRole('button', { name: 'Add these stops' }).click();
  await expect(page.getByTestId('stop-row')).toHaveCount(10);
  await expect(
    page.getByText('Route Planner takes up to 10 stops, so 2 were left out.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add stop' })).toBeDisabled();

  await page.getByLabel('Starting from').fill('Naples shop');
  await page.getByLabel('Come back to start').check();
  await page.getByRole('button', { name: 'Find the fastest order' }).click();
  const items = page.getByRole('list', { name: 'Fastest order' }).getByRole('listitem');
  await expect(items).toHaveCount(12);
  await expect(items.last()).toContainText('Back to start');
  // Start + 10 stops + return needs 10 waypoints; Google takes 9, so the link ends early.
  await expect(page.getByText(/the link ends at your last stop/)).toBeVisible();

  // Phone browsers keep 3 waypoints: the whole round trip in 3 chained parts.
  const parts = page.getByTestId('maps-parts');
  await expect(parts).toContainText('No Google Maps app? Open it in parts:');
  const links = parts.getByRole('link');
  await expect(links).toHaveText(['Part 1', 'Part 2', 'Part 3']);
  const hrefs = await links.evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).href));
  const legs = hrefs.map((h) => new URL(h).searchParams);
  expect(legs[0]!.get('origin')).toBe('Naples shop');
  expect(legs[1]!.get('origin')).toBe(legs[0]!.get('destination'));
  expect(legs[2]!.get('origin')).toBe(legs[1]!.get('destination'));
  expect(legs[2]!.get('destination')).toBe('Naples shop');
  for (const leg of legs) {
    expect((leg.get('waypoints') ?? '').split('|').length).toBeLessThanOrEqual(3);
  }
});

test('a HubSpot CSV fills the rows; the template downloads', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Paste a list or upload a spreadsheet').click();
  await page.getByLabel('Upload a CSV file').setInputFiles(HUBSPOT);
  await expect(page.getByLabel('Stop 1', { exact: true })).toHaveValue('Fort Myers job');
  await expect(page.getByLabel('Stop 2', { exact: true })).toHaveValue('Estero job');
  await expect(page.getByText('Ana Ruiz')).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download the template' }).click();
  expect((await download).suggestedFilename()).toBe('route-planner-template.csv');
});
