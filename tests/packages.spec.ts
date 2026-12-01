import { test, expect } from '@playwright/test';

test.describe('Packages', () => {
  test('all three packages render their price and duration', async ({ page }) => {
    await page.goto('/#packages');

    // .pkg's default text filter would also match "Suite" against the Audit
    // card's own description ("...the audit's findings...") since hasText is
    // a case-insensitive substring match — scope to the exact package name
    // instead of the whole card's text.
    const audit = page.locator('.pkg:has(.name:text-is("Audit"))');
    await expect(audit.locator('.price')).toHaveText('R7,500');
    await expect(audit.locator('.duration')).toHaveText('2 DAYS');

    const suite = page.locator('.pkg:has(.name:text-is("Suite"))');
    await expect(suite.locator('.price')).toHaveText('R18,000');
    await expect(suite.locator('.duration')).toHaveText('1–2 WEEKS');
    await expect(suite).toHaveClass(/featured/);

    const retainer = page.locator('.pkg:has(.name:text-is("Retainer"))');
    await expect(retainer.locator('.price')).toContainText('R8,000');
    await expect(retainer.locator('.duration')).toHaveText('4 HRS / WK');
  });

  test('clicking a package CTA jumps to the contact form with that package preselected', async ({ page }) => {
    await page.goto('/#packages');

    await page.getByRole('link', { name: 'Get the suite →' }).click();

    await expect(page).toHaveURL(/#contact$/);
    await expect(page.getByLabel('Interested in')).toHaveValue('Suite — R18,000');
  });

  test('the Retainer CTA preselects the retainer option', async ({ page }) => {
    await page.goto('/#packages');
    await page.getByRole('link', { name: 'Ask about a retainer →' }).click();
    await expect(page.getByLabel('Interested in')).toHaveValue('Retainer — R8,000/mo');
  });
});
