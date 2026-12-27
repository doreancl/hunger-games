import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

async function controlFontSizes(page: Page) {
  return page
    .locator('input:not([type="checkbox"]), select, textarea')
    .evaluateAll((controls) => controls.map((control) => parseFloat(getComputedStyle(control).fontSize)));
}

test('mobile input zoom fix: controls reach 16px so iOS does not zoom on focus', async ({ page }) => {
  await page.goto('/?hg-mobile-input-zoom-fix=on');
  await expect(page.locator('html')).toHaveAttribute('data-mobile-input-zoom-fix', '');
  await page.getByRole('button', { name: 'Mostrar opciones avanzadas' }).click();

  const sizes = await controlFontSizes(page);
  expect(sizes.length).toBeGreaterThan(3);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
});

test('mobile input zoom fix: off by default, sizes stay as they are', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  await expect(page.locator('html')).not.toHaveAttribute('data-mobile-input-zoom-fix');
  expect(Math.min(...(await controlFontSizes(page)))).toBeLessThan(16);
});
