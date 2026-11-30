import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';

import {
  assignSenderNumber,
  createOwner,
  customerTexts,
  deleteOwner,
  hasSupabase,
  nextWeekday,
  signIn,
  type TestOwner,
} from './e2e-helpers';

/**
 * The one moment, on a phone: sign in, import 15 customers from a CSV, one of them has opted out,
 * run a rain day, and every other customer has a Text button that opens Messages on the owner's
 * phone with their own number and their own text. Nothing is sent by us. Needs the local
 * Supabase stack (see e2e-helpers).
 */
test.skip(
  !hasSupabase && !process.env.CI,
  'Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (local Supabase).',
);

const CSV = fileURLToPath(new URL('./fixtures/customers.csv', import.meta.url));
// Pat Ruiz, the second line of the fixture.
const OPTED_OUT = { name: 'Pat Ruiz', phone: '+12395551101' };
const MARIA = { name: 'Maria Lopez', phone: '+12395551100' };

let owner: TestOwner;

test.beforeAll(async ({ request }) => {
  owner = await createOwner(request);
});

test.afterAll(async ({ request }) => {
  if (owner) await deleteOwner(request, owner.id);
});

test('import 15 customers, run a rain day, text each one from the phone, opted-out skipped', async ({
  page,
  request,
}) => {
  await signIn(page, owner, '/settings');
  await expect(page.getByRole('heading', { name: 'Your business' })).toBeVisible();
  await page.getByLabel('Business name').fill('Green Gulf Lawn');
  await page.getByLabel('Your cell').fill('(239) 555-0111');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();

  // Import the fixture: the preview shows all 15 before anything is saved.
  await page.goto('/customers/import');
  await page.getByLabel(/choose a csv|csv file|file/i).setInputFiles(CSV);
  await expect(page.getByText('Will be imported: 15 customers')).toBeVisible();
  await page.getByRole('button', { name: 'Import 15 customers' }).click();
  await expect(page).toHaveURL(/\/customers$/);
  await expect(page.getByRole('list', { name: 'Customers' }).getByRole('listitem')).toHaveCount(15);

  // A customer who once texted STOP to an earlier texting number is still skipped.
  const senderNumber = await assignSenderNumber(request, owner);
  expect(await customerTexts(request, OPTED_OUT.phone, senderNumber, 'STOP')).toBe(200);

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

  // Pick the Tuesday that is off; the new day follows as Wednesday.
  await page.goto(`/rain-day?from=${nextWeekday(2)}`);
  await expect(
    page.getByRole('heading', { name: /Tuesday customers \(0 of 14 texted\)/ }),
  ).toBeVisible();
  const list = page.getByRole('list', { name: 'Customers to text' });
  await expect(list.getByRole('listitem')).toHaveCount(15);
  await expect(list.getByRole('listitem').filter({ hasText: OPTED_OUT.name })).toContainText(
    'Skipped',
  );
  await expect(
    list.getByRole('listitem').filter({ hasText: OPTED_OUT.name }).getByTestId('text-from-phone'),
  ).toHaveCount(0);

  // Maria's button opens Messages with her number and her own text, and nobody else's.
  const maria = list.getByRole('listitem').filter({ hasText: MARIA.name });
  await expect(maria).toContainText('Hi Maria, the weather is wiping out our day');
  const href = (await maria.getByTestId('text-from-phone').getAttribute('href')) ?? '';
  expect(href.startsWith(`sms:${MARIA.phone}?&body=`)).toBe(true);
  expect(decodeURIComponent(href.split('body=')[1] ?? '')).toMatch(
    /^Hi Maria, the weather is wiping out our day, so we're moving your service to /,
  );
  await expect(list.getByTestId('text-from-phone')).toHaveCount(14);

  // "Next up" walks through them one by one, and the count follows.
  const nextUp = page.getByText(/^Next up:/);
  await expect(nextUp).toBeVisible();
  await nextUp.locator('..').getByTestId('text-from-phone').click();
  await expect(
    page.getByRole('heading', { name: /Tuesday customers \(1 of 14 texted\)/ }),
  ).toBeVisible();
  await expect(list.getByText('Texted')).toHaveCount(1);

  // The ticks are kept on this phone across a reload.
  await page.reload();
  await expect(
    page.getByRole('heading', { name: /Tuesday customers \(1 of 14 texted\)/ }),
  ).toBeVisible();
});
