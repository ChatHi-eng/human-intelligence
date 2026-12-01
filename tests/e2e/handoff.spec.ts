import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// The phone app sends people to palamapp.com when they finish with Stripe.
// That page (docs/404.html) hands them back to the app at the screen they
// left: palam://booking/<id>?stripe=success. A browser on a computer cannot
// follow a palam:// address, so this checks where the page points.

const html = fs.readFileSync(path.resolve(__dirname, '../../docs/404.html'), 'utf8');
const BOOKING = '00000000-0000-4000-8000-0000000b00d1';

const open = async (page: import('@playwright/test').Page, address: string) => {
  await page.route('https://palamapp.test/**', (route) =>
    route.request().resourceType() === 'document'
      ? route.fulfill({ status: 404, contentType: 'text/html', body: html })
      : route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
  // The page tries to leave for palam:// at once, which a computer's browser
  // cannot follow, so "finished loading" never comes: wait for the page to
  // arrive, not to settle.
  await page.goto(address, { waitUntil: 'commit' }).catch(() => undefined);
};

test('after paying, the hand-off page points back at the booking in the app', async ({ page }) => {
  await open(page, `https://palamapp.test/booking/${BOOKING}?stripe=success`);
  await expect(page.locator('#open-app')).toHaveAttribute(
    'href',
    `palam://booking/${BOOKING}?stripe=success`,
  );
});

test('after setting up payouts, it points back at session settings', async ({ page }) => {
  await open(page, 'https://palamapp.test/studio/session-settings?stripe=connect-return');
  await expect(page.locator('#open-app')).toHaveAttribute(
    'href',
    'palam://studio/session-settings?stripe=connect-return',
  );
});

test('any other missing page just offers to open the app', async ({ page }) => {
  await open(page, 'https://palamapp.test/somewhere/else?x=1');
  await expect(page.getByText('All done here')).toBeVisible();
  await expect(page.locator('#open-app')).toHaveAttribute('href', 'palam://');
});
