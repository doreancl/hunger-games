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

const KEYBOARD_OPEN_HEIGHT = 400;

/** Adds a roster row near the bottom of the screen, then opens an emulated keyboard over it. */
async function addTributeBehindKeyboard(page: Page) {
  const add = page.getByRole('button', { name: 'Añadir' });
  await add.evaluate((button) => {
    window.scrollBy(0, button.getBoundingClientRect().top - window.innerHeight + 200);
  });
  await add.click();
  const field = page.getByPlaceholder('Nombre del tributo');
  await expect(field).toBeFocused();

  // Chromium has no on-screen keyboard: shrink the visual viewport as iOS does.
  await page.evaluate((height) => {
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', { configurable: true, get: () => height });
    viewport.dispatchEvent(new Event('resize'));
  }, KEYBOARD_OPEN_HEIGHT);
  return field;
}

test('mobile input zoom fix: "Añadir" keeps the new row above the keyboard', async ({ page }) => {
  await page.goto('/?hg-mobile-input-zoom-fix=on');
  await expect(page.locator('html')).toHaveAttribute('data-mobile-input-zoom-fix', '');

  const field = await addTributeBehindKeyboard(page);
  await expect
    .poll(() => field.evaluate((input) => input.getBoundingClientRect().bottom))
    .toBeLessThan(KEYBOARD_OPEN_HEIGHT);
  expect(await field.evaluate((input) => input.getBoundingClientRect().top)).toBeGreaterThan(0);
});

test('mobile input zoom fix: off, the page does not scroll by itself', async ({ page }) => {
  await page.goto('/?hg-mobile-input-zoom-fix=off');
  await page.waitForLoadState('networkidle');

  const field = await addTributeBehindKeyboard(page);
  expect(await field.evaluate((input) => input.getBoundingClientRect().bottom)).toBeGreaterThan(
    KEYBOARD_OPEN_HEIGHT
  );
});

test('mobile input zoom fix: "Listo" or a tap outside closes the keyboard and keeps the name', async ({
  page
}) => {
  await page.goto('/?hg-mobile-input-zoom-fix=on');
  await expect(page.locator('html')).toHaveAttribute('data-mobile-input-zoom-fix', '');
  await page.getByRole('button', { name: 'Añadir' }).click();
  await page.getByPlaceholder('Nombre del tributo').fill('Sebastian');

  const name = page.getByRole('textbox', { name: 'Sebastian' });
  const done = page.getByRole('button', { name: 'Listo: cerrar teclado' });
  await done.tap();
  await expect(name).not.toBeFocused();
  await expect(name).toHaveValue('Sebastian');
  await expect(done).toBeHidden();

  await name.tap();
  await expect(done).toBeVisible();
  await page.getByRole('heading', { name: 'Setup de partida' }).tap();
  await expect(name).not.toBeFocused();
});

test('mobile input zoom fix: off, there is no "Listo" button', async ({ page }) => {
  await page.goto('/?hg-mobile-input-zoom-fix=off');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Añadir' }).click();
  await expect(page.getByPlaceholder('Nombre del tributo')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Listo: cerrar teclado' })).toBeHidden();
});
