import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * The one moment, signed out, on a phone: landing → your costs → this job → result.
 * The numbers are the hand-checked example in tests/unit/calculate.test.ts.
 * Nothing the owner types may leave the phone, so every request is recorded and checked.
 */

async function fillCosts(page: Page) {
  await page.getByLabel('Your trade (optional)').selectOption('lawn');
  await page.getByLabel('Truck and fuel').fill('600');
  await page.getByLabel('Insurance').fill('350');
  await page.getByLabel('Equipment').fill('300');
  await page.getByLabel('Phone and software').fill('120');
  await page.getByLabel('Other monthly costs').fill('130');
  await page.getByLabel('Pay per crew hour').fill('25');
  await page.getByLabel('Billable hours per week').fill('40');
  await page.getByLabel('Usual crew size').fill('2');
  await expect(page.getByLabel('Target margin')).toHaveValue('30');
}

async function fillJob(page: Page) {
  await page.getByLabel('Hours on site').fill('3');
  await page.getByLabel('Crew size on this job').fill('2');
  await page.getByLabel('Round-trip drive').fill('30');
  await page.getByLabel('Materials').fill('40');
  await page.getByLabel('Your planned price (optional)').fill('300');
}

test('an owner checks a price against their costs without an account', async ({
  page,
  context,
  baseURL,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const requests: { method: string; url: string }[] = [];
  page.on('request', (request) => requests.push({ method: request.method(), url: request.url() }));

  await page.goto('/');
  await page.getByTestId('start').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your costs');
  await expect(page.getByText('Saved on this phone only')).toBeVisible();

  await fillCosts(page);
  await page.getByRole('button', { name: 'Save and price a job' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This job');
  await expect(page.getByLabel('Crew size on this job')).toHaveValue('2');

  await fillJob(page);
  await page.getByRole('button', { name: 'Check the price' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your numbers');

  await expect(page.getByTestId('break-even')).toHaveText('$245.29');
  await expect(page.getByTestId('target-price')).toHaveText('$350.42');
  await expect(page.getByTestId('per-man-hour')).toHaveText('$37.14');
  await expect(page.getByTestId('verdict')).toContainText('Thin');
  await expect(page.getByTestId('more-overhead')).toContainText('$251.35');
  await expect(page.getByText('Estimate only, based on the numbers you entered.')).toBeVisible();

  await page.getByRole('button', { name: 'Copy result' }).click();
  await expect(page.getByText('Copied.')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('Break-even price: $245.29');

  await page.getByRole('button', { name: 'Check another job' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This job');
  await expect(page.getByLabel('Hours on site')).toHaveValue('');

  // Costs are remembered on this phone: a fresh visit goes straight to the job.
  await page.goto('/check');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This job');
  const saved = await page.evaluate(() => localStorage.getItem('quote-check.costs.v1'));
  expect(saved).toContain('"payPerHour":"25"');

  const origin = new URL(baseURL ?? '').origin;
  expect(requests.filter((r) => new URL(r.url).origin !== origin)).toEqual([]);
  expect(requests.filter((r) => r.method !== 'GET')).toEqual([]);
  // GETs to our own origin carry no typed numbers: the only query param allowed is Next's _rsc.
  const withParams = requests.filter((r) =>
    [...new URL(r.url).searchParams.keys()].some((key) => key !== '_rsc'),
  );
  expect(withParams).toEqual([]);
});

test('a missing number is pointed out next to its field', async ({ page }) => {
  await page.goto('/check');

  await page.getByRole('button', { name: 'Save and price a job' }).click();

  await expect(page.getByLabel('Pay per crew hour')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Pay per crew hour')).toBeFocused();
  await expect(page.getByText('Enter pay per crew hour in dollars.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your costs');
});

test('saved costs that no longer pass the checks open on the costs step, marked', async ({
  page,
}) => {
  // 0.5 billable hours a week was allowed by an earlier version; the minimum is now 1.
  await page.addInitScript(() => {
    localStorage.setItem(
      'quote-check.costs.v1',
      JSON.stringify({
        truckFuel: '600',
        insurance: '350',
        equipment: '300',
        phoneSoftware: '120',
        other: '130',
        payPerHour: '25',
        hoursPerWeek: '0.5',
        crewSize: '2',
        marginPercent: '30',
        trade: 'lawn',
      }),
    );
  });

  await page.goto('/check');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your costs');
  await expect(page.getByText('One of your saved costs needs a fix')).toBeVisible();
  const hours = page.getByLabel('Billable hours per week');
  await expect(hours).toHaveAttribute('aria-invalid', 'true');
  await expect(hours).toBeFocused();

  // Fixing the field clears its mark and the alert before Save is pressed.
  await hours.fill('40');
  await expect(hours).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('One of your saved costs needs a fix')).toHaveCount(0);
});

test('job numbers survive a trip to change the costs', async ({ page }) => {
  await page.goto('/check');
  await fillCosts(page);
  await page.getByRole('button', { name: 'Save and price a job' }).click();
  await page.getByLabel('Hours on site').fill('4');

  await page.getByRole('button', { name: 'Change your costs' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your costs');
  await expect(page.getByLabel('Pay per crew hour')).toHaveValue('25');
  await page.getByLabel('Usual crew size').fill('3');
  await page.getByRole('button', { name: 'Save and price a job' }).click();

  await expect(page.getByLabel('Hours on site')).toHaveValue('4');
  // The crew size was never touched on the job, so it follows the new usual crew.
  await expect(page.getByLabel('Crew size on this job')).toHaveValue('3');
});

test('the tool fits a 320px-wide phone with no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });

  for (const path of ['/', '/check']) {
    await page.goto(path);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth, path).toBeLessThanOrEqual(320);
  }
});
