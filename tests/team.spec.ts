import { test, expect } from '@playwright/test';

test.describe('Team', () => {
  test('the nav link scrolls to the team section', async ({ page }) => {
    await page.goto('/');
    await page.locator('.nav-links').getByRole('link', { name: 'Team' }).click();

    await expect(page).toHaveURL(/#team$/);
    await expect(page.getByRole('heading', { name: 'Who tests your product' })).toBeInViewport();
  });
});
