import { test, expect } from '@playwright/test';

test.describe('For agencies', () => {
  test('the nav link scrolls to the agencies section', async ({ page }) => {
    await page.goto('/');
    await page.locator('.nav-links').getByRole('link', { name: 'For agencies' }).click();

    await expect(page).toHaveURL(/#agencies$/);
    await expect(page.getByRole('heading', { name: 'For agencies' })).toBeInViewport();
  });

  test('the agency CTA preselects agency support in the contact form', async ({ page }) => {
    await page.goto('/#agencies');
    await page.getByRole('link', { name: 'Ask about agency support →' }).click();

    await expect(page).toHaveURL(/#contact$/);
    await expect(page.getByLabel('Interested in')).toHaveValue('Agency testing support');
  });
});
