import { test, expect } from '@playwright/test';

// These tests intercept every request to /api/contact with page.route() and
// never let it reach the network. The real endpoint sends actual email
// through Resend and is now rate-limited (5 requests / 10 min per IP) —
// running a full test suite against it repeatedly would either spam a real
// inbox or start failing on rate limits that have nothing to do with the
// thing under test. Mocking keeps these tests fast, deterministic, and safe
// to run as often as you like.

async function fillValidForm(page: import('@playwright/test').Page) {
  await page.getByLabel('Name').fill('Ada Lovelace');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel("What's breaking?").fill('Checkout fails silently on retry.');
}

test.describe('Contact form validation', () => {
  test('blocks submission when required fields are empty, without calling the API', async ({ page }) => {
    let apiCalled = false;
    await page.route('**/api/contact', () => { apiCalled = true; });

    await page.goto('/#contact');
    await page.getByRole('button', { name: 'Send inquiry' }).click();

    await expect(page.locator('#cf-status')).toContainText('Fill in your name, email');
    expect(apiCalled).toBe(false);
  });
});

test.describe('Contact form submission', () => {
  test('shows a success message and resets the form on a 200 response', async ({ page }) => {
    let sentBody: Record<string, unknown> | null = null;

    await page.route('**/api/contact', async (route) => {
      sentBody = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    });

    await page.goto('/#contact');
    await fillValidForm(page);
    await page.getByLabel('Interested in').selectOption('Suite — R18,000');
    await page.getByRole('button', { name: 'Send inquiry' }).click();

    await expect(page.locator('#cf-status')).toContainText('Sent');
    await expect(page.getByLabel('Name')).toHaveValue('');
    await expect(page.getByLabel('Email')).toHaveValue('');

    expect(sentBody).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      package: 'Suite — R18,000',
      message: 'Checkout fails silently on retry.',
      company: '',
    });
  });

  test('surfaces the server error message on a 400 response and re-enables the button', async ({ page }) => {
    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'That email address doesn’t look right.' }),
      });
    });

    await page.goto('/#contact');
    await fillValidForm(page);
    const submitBtn = page.getByRole('button', { name: 'Send inquiry' });
    await submitBtn.click();

    await expect(page.locator('#cf-status')).toContainText('doesn’t look right');
    await expect(submitBtn).toBeEnabled();
    await expect(submitBtn).toHaveText('Send inquiry');
  });

  test('shows a wait time on a 429 rate-limit response', async ({ page }) => {
    await page.route('**/api/contact', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        headers: { 'Retry-After': '300' },
        body: JSON.stringify({ error: 'Too many requests.' }),
      });
    });

    await page.goto('/#contact');
    await fillValidForm(page);
    await page.getByRole('button', { name: 'Send inquiry' }).click();

    await expect(page.locator('#cf-status')).toContainText('try again in about 5 minutes');
  });

  test('shows a network-error message when the request fails outright', async ({ page }) => {
    await page.route('**/api/contact', (route) => route.abort('failed'));

    await page.goto('/#contact');
    await fillValidForm(page);
    await page.getByRole('button', { name: 'Send inquiry' }).click();

    await expect(page.locator('#cf-status')).toContainText('Network error');
  });

  test('disables the submit button while the request is in flight', async ({ page }) => {
    // A fixed delay here would be flaky either way — too short and the
    // assertion might poll after the button already re-enabled, too long and
    // it slows the suite for no reason. Instead, gate the mocked response on
    // a promise the test controls, so "in flight" is deterministic: the
    // request literally cannot resolve until this test says so.
    let releaseResponse: () => void;
    const responseGate = new Promise<void>((resolve) => { releaseResponse = resolve; });

    await page.route('**/api/contact', async (route) => {
      await responseGate;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    });

    await page.goto('/#contact');
    await fillValidForm(page);
    // #cf-submit rather than a role+name locator: the button's accessible
    // name changes to "Sending…" mid-flow, which would make a name-based
    // locator stop matching right when we need to inspect it.
    const submitBtn = page.locator('#cf-submit');
    await submitBtn.click();

    await expect(submitBtn).toBeDisabled();
    await expect(submitBtn).toHaveText('Sending…');

    releaseResponse!();

    await expect(page.locator('#cf-status')).toContainText('Sent');
    await expect(submitBtn).toBeEnabled();
  });
});

test.describe('Honeypot field', () => {
  test('the company field is present but hidden from sighted users and out of tab order', async ({ page }) => {
    await page.goto('/#contact');
    const honeypot = page.locator('#cf-company');

    await expect(honeypot).toBeAttached();
    await expect(honeypot).toHaveAttribute('tabindex', '-1');
    await expect(honeypot.locator('xpath=ancestor::div[contains(@class,"hp-field")]')).toHaveAttribute('aria-hidden', 'true');

    const box = await honeypot.boundingBox();
    // Positioned off-screen (see .hp-field in styles.css), not just visually
    // hidden — real visitors never see it, but it still submits with the form.
    expect(box === null || box.x < 0).toBeTruthy();
  });

  test('a filled honeypot still sends the request (server decides what to do with it)', async ({ page }) => {
    let sentBody: Record<string, unknown> | null = null;
    await page.route('**/api/contact', async (route) => {
      sentBody = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    });

    await page.goto('/#contact');
    await fillValidForm(page);
    // A bot would blindly fill every field, including the hidden one.
    await page.locator('#cf-company').fill('Acme Corp');
    await page.getByRole('button', { name: 'Send inquiry' }).click();

    await expect(page.locator('#cf-status')).toContainText('Sent');
    expect(sentBody).toMatchObject({ company: 'Acme Corp' });
  });
});
