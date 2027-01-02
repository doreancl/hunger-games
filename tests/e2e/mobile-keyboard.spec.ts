import { expect, test, type Page } from '@playwright/test';

const PHONE = { width: 390, height: 844 };
// Tablets keep the two-column setup, where names are edited in the roster rows.
const TABLET = { width: 820, height: 1180 };

test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

async function controlFontSizes(page: Page) {
  return page
    .locator('input:not([type="checkbox"]), select, textarea')
    .evaluateAll((controls) => controls.map((control) => parseFloat(getComputedStyle(control).fontSize)));
}

test('mobile keyboard: controls reach 16px so iOS does not zoom on focus', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Mostrar opciones avanzadas' }).click();

  const sizes = await controlFontSizes(page);
  expect(sizes.length).toBeGreaterThan(3);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
});

const KEYBOARD_OPEN_HEIGHT = 400;

/** Chromium has no on-screen keyboard: shrink the visual viewport as iOS does. */
async function openKeyboard(page: Page) {
  await page.evaluate((height) => {
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, 'height', { configurable: true, get: () => height });
    viewport.dispatchEvent(new Event('resize'));
  }, KEYBOARD_OPEN_HEIGHT);
}

/** Adds a roster row near the bottom of the screen, then opens an emulated keyboard over it. */
async function addTributeBehindKeyboard(page: Page) {
  const add = page.getByRole('button', { name: 'Añadir' });
  await add.evaluate((button) => {
    window.scrollBy(0, button.getBoundingClientRect().top - window.innerHeight + 200);
  });
  await add.click();
  const field = page.getByPlaceholder('Nombre del tributo');
  await expect(field).toBeFocused();

  await openKeyboard(page);
  return field;
}

test.describe('tablet roster rows', () => {
  test.use({ viewport: TABLET });

  test('mobile keyboard: "Añadir" keeps the new row above the keyboard', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const field = await addTributeBehindKeyboard(page);
    await expect
      .poll(() => field.evaluate((input) => input.getBoundingClientRect().bottom))
      .toBeLessThan(KEYBOARD_OPEN_HEIGHT);
    expect(await field.evaluate((input) => input.getBoundingClientRect().top)).toBeGreaterThan(0);
  });

  test('mobile keyboard: "Listo" or a tap outside closes the keyboard and keeps the name', async ({
    page
  }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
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
});

test('mobile keyboard: the composer and the start button stay above the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  const input = page.getByRole('textbox', { name: 'Nombre del tributo' });
  await input.tap();
  await openKeyboard(page);

  const dock = page.locator('[data-keyboard-dock]');
  await expect
    .poll(() => dock.evaluate((element) => Math.round(element.getBoundingClientRect().bottom)))
    .toBe(KEYBOARD_OPEN_HEIGHT);

  await input.fill('Ana');
  await page.getByRole('button', { name: 'Añadir tributo' }).tap();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await expect(page.getByTestId('composer-count')).toHaveText('1 tributo + 9 al azar');
});
