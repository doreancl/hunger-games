import { expect, test, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

const FRIENDS = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede', 'Gabi', 'Hugo', 'Inés', 'Juan', 'Kari'];

const tributes = (page: Page) => page.getByTestId('composer-tributes').getByRole('listitem');
const nameInput = (page: Page) => page.getByRole('textbox', { name: /ombre del tributo/ });
const count = (page: Page) => page.getByTestId('composer-count');
const start = (page: Page) => page.getByRole('button', { name: 'Iniciar simulación' });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  // Until the page is ready, the last line of a pasted list waits in the field (MC-06).
  await expect(start(page)).toBeEnabled({ timeout: 20000 });
});

test('MC-01 a pasted list fills the roster and starts with those names', async ({ page }) => {
  await nameInput(page).fill(FRIENDS.map((name, index) => `${index + 1}. ${name}`).join('\n'));

  await expect(tributes(page)).toHaveText(FRIENDS);
  await expect(start(page)).toBeInViewport();
  await start(page).tap();
  await expect(page).toHaveURL(/\/sessions\//, { timeout: 20000 });
  await expect(page.getByText('Kari').first()).toBeAttached();
});

test('MC-02 Enter adds names one by one and the rest can be filled at random', async ({ page }) => {
  await nameInput(page).focus();
  for (const name of FRIENDS.slice(0, 7)) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
  await expect(count(page)).toHaveText('7 tributos');

  await page.getByRole('button', { name: 'Añadir 3 al azar' }).tap();
  await expect(tributes(page)).toHaveCount(10);
  await expect(tributes(page).first()).toHaveText('Ana');
  await expect(start(page)).toBeInViewport();
});

test('MC-03 choosing a saga adds its movies without losing typed names', async ({ page }) => {
  await nameInput(page).fill('Ana\nBeto\n');
  await page.getByRole('button', { name: 'Star Wars' }).tap();
  await expect(count(page)).toHaveText('14 tributos');

  const movie = page.getByRole('button', { name: 'A New Hope' });
  await expect(movie).toHaveAttribute('aria-pressed', 'true');
  await movie.tap();
  await expect(movie).toHaveAttribute('aria-pressed', 'false');
  await expect(count(page)).toHaveText('8 tributos');

  await page.getByRole('button', { name: 'Mis nombres' }).tap();
  await expect(tributes(page)).toHaveText(['Ana', 'Beto']);
});

test('MC-04 a tribute can be renamed and removed', async ({ page }) => {
  await nameInput(page).fill('Ana\nBeto\n');
  await page.getByRole('button', { name: 'Editar nombre Ana' }).tap();
  await expect(nameInput(page)).toHaveValue('Ana');
  await nameInput(page).fill('Anita');
  await page.getByRole('button', { name: 'Guardar nombre' }).tap();
  await expect(tributes(page)).toHaveText(['Anita', 'Beto']);

  await page.getByRole('button', { name: 'Quitar Beto' }).tap();
  await expect(tributes(page)).toHaveText(['Anita']);
});

test('MC-05 a list over the maximum says how many to remove instead of dropping names', async ({
  page
}) => {
  await nameInput(page).fill(Array.from({ length: 50 }, (_, index) => `Amigo ${index + 1}`).join('\n'));
  await expect(tributes(page)).toHaveCount(50);
  await expect(page.getByRole('button', { name: 'Sobran 2' })).toBeInViewport();
  await expect(start(page)).toBeHidden();
});

test('MC-06 a list pasted before the page finishes loading is not lost', async ({ page }) => {
  let releaseScripts = () => {};
  const scriptsReleased = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route('**/_next/static/**/*.js*', async (route) => {
    await scriptsReleased;
    await route.continue();
  });

  await page.goto('/', { waitUntil: 'commit' });
  await nameInput(page).fill('Ana\nBeto');
  releaseScripts();
  // The last line has no Enter yet: it may still be half typed, so it stays in the field.
  await expect(tributes(page)).toHaveText(['Ana'], { timeout: 20000 });
  await expect(nameInput(page)).toHaveValue('Beto');
});

test('MC-07 dropping a movie keeps the characters other selected movies share', async ({ page }) => {
  await page.getByRole('button', { name: 'Percy Jackson' }).tap();
  await expect(count(page)).toHaveText('18 tributos');
  await page.getByRole('button', { name: 'Editar nombre Percy Jackson' }).tap();
  await nameInput(page).fill('Percy el grande\n');

  await page.getByRole('button', { name: /The Lightning Thief$/ }).tap();
  await expect(tributes(page).filter({ hasText: 'Percy el grande' })).toHaveCount(1);
  await expect(tributes(page).filter({ hasText: 'Annabeth' })).toHaveCount(1);
  await expect(start(page)).toBeInViewport();
});

test('MC-08 text not sent yet is saved before acting on the roster', async ({ page }) => {
  await nameInput(page).fill(`${FRIENDS.slice(0, 9).join('\n')}\n`);
  await nameInput(page).fill('Juan');
  await page.getByRole('button', { name: 'Editar nombre Ana' }).tap();
  await expect(tributes(page)).toHaveCount(10);
  await expect(nameInput(page)).toHaveValue('Ana');

  await nameInput(page).fill('Anita');
  const created = page.waitForRequest(
    (request) => request.method() === 'POST' && request.url().endsWith('/api/matches')
  );
  await start(page).tap();
  const { participant_names: names } = (await created).postDataJSON() as {
    participant_names: string[];
  };
  expect(names).toEqual(['Anita', ...FRIENDS.slice(1, 10)]);
});

test('MC-09 changing saga while renaming does not leave the name behind', async ({ page }) => {
  await page.getByRole('button', { name: 'Star Wars' }).tap();
  await page.getByRole('button', { name: 'Editar nombre Luke Skywalker' }).tap();
  await page.getByRole('button', { name: 'Harry Potter' }).tap();
  await expect(nameInput(page)).toHaveValue('');
  await expect(tributes(page).filter({ hasText: 'Luke' })).toHaveCount(0);
});

test('MC-10 names sent while the page finishes loading are kept once', async ({ page }) => {
  // Sends the list at the first moment React listens, before the load-time resets of the roster.
  await page.addInitScript(() => {
    const send = () => {
      const field = document.querySelector<HTMLTextAreaElement>('[data-keyboard-dock] textarea');
      if (!field || !Object.keys(field).some((key) => key.startsWith('__reactProps'))) {
        setTimeout(send, 0);
        return;
      }
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
        field,
        'Ana\nBeto'
      );
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    send();
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('/');
  await expect(tributes(page)).toHaveText(['Ana'], { timeout: 20000 });
  await expect(nameInput(page)).toHaveValue('Beto');
});

for (const path of ['/', '/en', '/pt', '/sessions']) {
  test(`MC-11 the site menu fits on one line, aligned with the page, at ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 664 });
    await page.goto(path);
    const layout = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const items = [...document.querySelectorAll('body > header a, body > header button')];
      return {
        pageWidth: document.documentElement.scrollWidth,
        logoLeft: box('body > header a').left,
        titleLeft: box('main h1').left,
        centers: new Set(
          items.map((item) => {
            const { top, height } = item.getBoundingClientRect();
            return Math.round(top + height / 2);
          })
        ).size,
        smallest: Math.min(...items.map((item) => item.getBoundingClientRect().height))
      };
    });
    expect(layout.pageWidth).toBe(320);
    expect(layout.logoLeft).toBe(layout.titleLeft);
    expect(layout.centers).toBe(1);
    expect(layout.smallest).toBeGreaterThanOrEqual(44);
  });
}

for (const { typed, total, text } of [
  { typed: [], total: 10, text: 'Sin nombres: entran 10 al azar' },
  { typed: ['Ana'], total: 10, text: '1 tributo + 9 al azar' },
  { typed: ['Ana', 'Beto'], total: 2, text: '2 tributos' }
]) {
  test(`MC-12 a match can start with ${typed.length} names`, async ({ page }) => {
    if (typed.length > 0) {
      await nameInput(page).fill(`${typed.join('\n')}\n`);
    }
    await expect(count(page)).toHaveText(text);
    const created = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith('/api/matches')
    );
    await start(page).tap();
    const { participant_names: names } = (await created).postDataJSON() as {
      participant_names: string[];
    };
    expect(names.slice(0, typed.length)).toEqual(typed);
    expect(new Set(names).size).toBe(total);
    await expect(page).toHaveURL(/\/sessions\//, { timeout: 20000 });
  });
}

test('MC-13 names typed at a normal pace while the page loads are not split', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await page.goto('/', { waitUntil: 'commit' });
  await nameInput(page).focus();
  for (const name of FRIENDS.slice(0, 6)) {
    await page.keyboard.type(name, { delay: 110 });
    await page.keyboard.press('Enter');
  }
  await page.keyboard.type('Gabi', { delay: 110 });
  await expect(tributes(page)).toHaveText(FRIENDS.slice(0, 6), { timeout: 20000 });
  await expect(nameInput(page)).toHaveValue('Gabi');
});

test('MC-14 a start that fails keeps the names', async ({ page }) => {
  await page.route('**/api/matches', (route) => route.fulfill({ status: 500, body: '{}' }));
  await nameInput(page).fill(FRIENDS.join('\n'));
  const failed = page.waitForResponse('**/api/matches');
  await start(page).tap();
  await failed;
  await expect(start(page)).toBeEnabled();
  await expect(tributes(page)).toHaveText(FRIENDS);
});

test('MC-15 the actions of a saved match are on screen in History', async ({ page }) => {
  await nameInput(page).fill('Ana\nBeto\n');
  await start(page).tap();
  await expect(page).toHaveURL(/\/sessions\//, { timeout: 20000 });
  await page.goto('/sessions');
  const remove = page.getByRole('button', { name: 'Eliminar' });
  await expect(remove).toBeVisible();
  expect(
    await remove.evaluate((button) => button.getBoundingClientRect().right <= window.innerWidth)
  ).toBe(true);
  expect(
    await page
      .locator('[data-slot="table-container"]')
      .evaluate((element) => element.scrollWidth <= element.clientWidth)
  ).toBe(true);
});

test('MC-16 duplicating a match keeps the typed names and the names added meanwhile', async ({ page }) => {
  await nameInput(page).fill('Ana\nBeto\nCaro\n');
  await start(page).tap();
  await expect(page).toHaveURL(/\/sessions\//, { timeout: 20000 });
  await page.goto('/sessions');
  await page.getByRole('link', { name: 'Duplicar' }).tap();
  await expect(page).toHaveURL(/prefill=/);
  await expect(tributes(page)).toHaveText(['Ana', 'Beto', 'Caro']);

  // Same page on a slow load: the list is pasted before the saved match is applied.
  let releaseScripts = () => {};
  const scriptsReleased = new Promise<void>((resolve) => {
    releaseScripts = resolve;
  });
  await page.route('**/_next/static/**/*.js*', async (route) => {
    await scriptsReleased;
    await route.continue();
  });
  await page.goto(page.url(), { waitUntil: 'commit' });
  await nameInput(page).fill('Dani\nEli');
  releaseScripts();
  await expect(tributes(page)).toHaveText(['Ana', 'Beto', 'Caro', 'Dani'], { timeout: 20000 });
  await expect(nameInput(page)).toHaveValue('Eli');

  const created = page.waitForRequest(
    (request) => request.method() === 'POST' && request.url().endsWith('/api/matches')
  );
  await start(page).tap();
  expect((await created).postDataJSON().participant_names).toEqual(['Ana', 'Beto', 'Caro', 'Dani', 'Eli']);
});

test('MC-17 an unreadable history does not block the setup when duplicating', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('hunger-games.local-matches.v1', '{bad-json'));
  await page.goto('/?prefill=missing');
  await expect(start(page)).toBeEnabled({ timeout: 20000 });
  await nameInput(page).fill('Ana\n');
  await expect(tributes(page)).toHaveText(['Ana']);
});

test('MC-18 duplicating a saga match shows which saga is selected', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 664 });
  await page.getByRole('button', { name: 'Percy Jackson', exact: true }).tap();
  await expect(page.getByTestId('composer-tributes').getByRole('listitem').first()).toBeVisible();
  await start(page).tap();
  await expect(page).toHaveURL(/\/sessions\//, { timeout: 20000 });
  await page.goto('/sessions');
  await page.getByRole('link', { name: 'Duplicar' }).tap();
  const chip = page.getByRole('button', { name: 'Percy Jackson', exact: true });
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(chip).toBeInViewport({ ratio: 1 });
});
