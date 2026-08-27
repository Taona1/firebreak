import { test, expect } from '@playwright/test';

const CALENDLY_URL = 'https://calendly.com/munyukikaristo/30min';

test.describe('Home page', () => {
  test('loads with the right title and hero', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Firebreak/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Ship fast.');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Break less.');
  });

  test('header primary CTA links out to the Calendly scope call', async ({ page }) => {
    await page.goto('/');
    const headerCta = page.locator('header').getByRole('link', { name: 'Book a scope call' });
    await expect(headerCta).toHaveAttribute('href', CALENDLY_URL);
    await expect(headerCta).toHaveAttribute('target', '_blank');
    await expect(headerCta).toHaveAttribute('rel', /noopener/);
  });

  test('hero primary CTA links out to the Calendly scope call', async ({ page }) => {
    await page.goto('/');
    const heroCta = page.getByRole('link', { name: 'Book a free scope call' });
    await expect(heroCta).toHaveAttribute('href', CALENDLY_URL);
    await expect(heroCta).toHaveAttribute('target', '_blank');
  });

  test('"See all packages" scrolls to the Packages section', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'See all packages' }).click();
    await expect(page).toHaveURL(/#packages$/);
    await expect(page.getByRole('heading', { name: 'Packages' })).toBeInViewport();
  });

  test('top nav links resolve to their sections', async ({ page }) => {
    await page.goto('/');
    const nav = page.locator('.nav-links');

    await nav.getByRole('link', { name: 'Approach' }).click();
    await expect(page).toHaveURL(/#work$/);

    await nav.getByRole('link', { name: 'Packages' }).click();
    await expect(page).toHaveURL(/#packages$/);

    await nav.getByRole('link', { name: 'Process' }).click();
    await expect(page).toHaveURL(/#process$/);
    await expect(page.getByRole('heading', { name: 'How it runs' })).toBeInViewport();
  });

  test('scope-call step in the Process section links to Calendly', async ({ page }) => {
    await page.goto('/#process');
    const stepLink = page.getByRole('link', { name: 'Book the scope call →' });
    await expect(stepLink).toHaveAttribute('href', CALENDLY_URL);
  });
});
