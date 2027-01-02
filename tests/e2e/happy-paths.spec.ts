import { expect, test, type Locator, type Page } from '@playwright/test';

const LOCAL_MATCHES_STORAGE_KEY = 'hunger-games.local-matches.v1';
const LOCAL_RUNTIME_STORAGE_KEY = 'hunger-games.local-runtime.v1';

// The server-rendered page is visible before the app finishes starting, so on a slow runner the
// first click can be lost. Only use this for clicks that are safe to repeat.
async function clickUntilVisible(button: Locator, result: Locator) {
  await expect(async () => {
    await button.click({ timeout: 2000 });
    await expect(result).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20000 });
}

// The seed is not exposed in the UI, so inject it into the create request to keep runs reproducible.
async function forceMatchSeed(page: Page, seed: string) {
  await page.route('**/api/matches', async (route) => {
    const payload = route.request().postDataJSON();
    await route.continue({
      postData: { ...payload, settings: { ...payload.settings, seed } }
    });
  });
}

async function configureStarWarsRoster(page: Page, seed: string) {
  await forceMatchSeed(page, seed);
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { name: 'Setup de partida' })).toBeVisible();

  await clickUntilVisible(
    page.getByRole('button', { name: 'Star Wars' }),
    page.getByLabel('A New Hope')
  );
  await page.getByLabel('A New Hope').check();
  await page.getByLabel('The Empire Strikes Back').check();
  await expect(page.getByText('Seleccionados: 12')).toBeVisible();

  await expect(page.getByText('12 personajes seleccionados')).toBeVisible();
}

async function startSimulation(page: Page, seed: string, speed: '1x' | '2x' | '4x' = '2x') {
  await configureStarWarsRoster(page, seed);
  await page.getByRole('button', { name: 'Iniciar simulación' }).click();

  await expect(page.getByRole('heading', { name: 'Feed narrativo' })).toBeVisible({
    timeout: 20000
  });
  await expect(page.getByTestId('info-message')).toContainText('Simulación iniciada');
  await expect(page.getByTestId('kpi-turn')).toContainText('0');
  await expect(page.getByTestId('kpi-alive')).toContainText('12');

  if (speed !== '2x') {
    await page.getByRole('button', { name: `Reproducir a ${speed}` }).click();
  }
}

async function getRuntimeTurn(page: Page) {
  const runtime = await page.evaluate((storageKey) => {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as {
      runtime?: {
        snapshot_envelope?: {
          snapshot?: {
            match?: {
              turn_number?: number;
            };
          };
        };
      };
    };
    return parsed.runtime?.snapshot_envelope?.snapshot?.match?.turn_number ?? null;
  }, LOCAL_RUNTIME_STORAGE_KEY);

  expect(runtime).not.toBeNull();
  return runtime as number;
}

async function getRuntimeMatchId(page: Page) {
  return page.evaluate((storageKey) => {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as {
        runtime?: {
          snapshot_envelope?: {
            snapshot?: {
              match?: {
                id?: string;
              };
            };
          };
        };
      };
      return parsed.runtime?.snapshot_envelope?.snapshot?.match?.id ?? null;
    } catch {
      return null;
    }
  }, LOCAL_RUNTIME_STORAGE_KEY);
}

async function getLocalMatchIds(page: Page) {
  return page.evaluate((matchesKey) => {
    const raw = window.localStorage.getItem(matchesKey);
    if (!raw) {
      return [] as string[];
    }

    try {
      const parsed = JSON.parse(raw) as {
        matches?: Array<{ id: string }>;
      };
      return Array.isArray(parsed.matches) ? parsed.matches.map((item) => item.id) : [];
    } catch {
      return [];
    }
  }, LOCAL_MATCHES_STORAGE_KEY);
}

test('HP-01 starts a valid simulation from setup', async ({ page }) => {
  await startSimulation(page, 'arena-hp01', '2x');

  await expect(page).toHaveURL(/\/sessions\//);
  await expect(page.getByText('Fase actual:', { exact: false })).toContainText('Bloodbath');
  await expect(page.getByText('Configuracion valida para iniciar.')).toHaveCount(0);

  const localState = await page.evaluate(([matchesKey, runtimeKey]) => ({
    hasMatches: Boolean(window.localStorage.getItem(matchesKey)),
    hasRuntime: Boolean(window.localStorage.getItem(runtimeKey))
  }), [LOCAL_MATCHES_STORAGE_KEY, LOCAL_RUNTIME_STORAGE_KEY]);

  expect(localState).toEqual({ hasMatches: true, hasRuntime: true });
});

test('HP-00 new match opens clean setup even when a saved match exists', async ({ page }) => {
  await startSimulation(page, 'arena-hp00', '4x');

  await page.goto('/');

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Setup de partida' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Partir de cero' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '1.1) Películas' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Iniciar simulación' })).toBeEnabled();
  await expect(page.getByText(/seed/i)).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Ritmo inicial' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Feed narrativo' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Participantes' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Relaciones destacadas' })).toHaveCount(0);
});

test('HP-04 selects roster by default and allows global toggle', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await clickUntilVisible(
    page.getByRole('button', { name: 'Star Wars' }),
    page.getByLabel('A New Hope')
  );
  await page.getByLabel('A New Hope').check();

  await expect(page.getByText('Seleccionados: 6')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Seleccionar todo el roster' })).toBeChecked();

  await page.getByRole('checkbox', { name: 'Seleccionar todo el roster' }).uncheck();
  await expect(page.getByText('Seleccionados: 0')).toBeVisible();

  await page.getByRole('checkbox', { name: 'Seleccionar todo el roster' }).check();
  await expect(page.getByText('Seleccionados: 6')).toBeVisible();
});

test('HP-05 /new redirects to the main setup', async ({ page }) => {
  await page.goto('/new');

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Setup de partida' })).toBeVisible();
});

test('HP-02 preserves progress after advancing and refreshing', async ({ page }) => {
  await startSimulation(page, 'arena-hp02', '1x');

  // Two turns take about 5 s at 1x, plus the first compile of the advance route in `next dev`.
  await expect.poll(() => getRuntimeTurn(page), { timeout: 15000 }).toBeGreaterThanOrEqual(2);
  await page.getByRole('button', { name: 'Pausar simulación' }).click();
  const feedCountBeforeReload = await page.getByTestId('feed-item').count();
  expect(feedCountBeforeReload).toBeGreaterThanOrEqual(2);

  const turnBeforeReload = await getRuntimeTurn(page);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'Feed narrativo' })).toBeVisible();
  await expect(page.getByTestId('feed-item')).toHaveCount(feedCountBeforeReload);
  await expect(page.getByTestId('kpi-turn')).toContainText(String(turnBeforeReload));
  await expect(page.getByTestId('kpi-alive')).toContainText(/\d+/);
  await expect(page.getByRole('button', { name: 'Reproducir a 1x' })).toBeEnabled();
});

test('HP-03 resumes a saved match from history', async ({ page }) => {
  await startSimulation(page, 'arena-hp03', '4x');
  await expect.poll(() => getRuntimeTurn(page), { timeout: 5000 }).toBeGreaterThanOrEqual(1);
  await page.getByRole('button', { name: 'Pausar simulación' }).click();
  await expect(page.getByTestId('kpi-speed')).toContainText('Pausa');

  const expectedTurn = await getRuntimeTurn(page);

  await page.goto('/sessions');
  await expect(page.getByRole('heading', { name: 'Historial de partidas' })).toBeVisible();
  await page.getByRole('link', { name: 'Reanudar' }).first().click();

  await expect(page).toHaveURL(/\/sessions\//);
  await expect(page.getByRole('heading', { name: 'Feed narrativo' })).toBeVisible();
  await expect(page.getByTestId('feed-item').first()).toBeVisible();
  await expect(page.getByTestId('kpi-turn')).toContainText(String(expectedTurn));
  await expect(page.getByRole('button', { name: 'Reproducir a 4x' })).toBeEnabled();
});

test('HP-15 duplicates a saved match from history into a ready-to-start setup', async ({ page }) => {
  await startSimulation(page, 'arena-hp15', '4x');
  await expect.poll(() => getRuntimeTurn(page), { timeout: 15000 }).toBeGreaterThanOrEqual(1);
  await page.getByRole('button', { name: 'Pausar simulación' }).click();
  await expect(page.getByTestId('kpi-speed')).toContainText('Pausa');
  const expectedTurn = await getRuntimeTurn(page);

  await page.goto('/sessions');
  await page.getByRole('link', { name: 'Duplicar' }).first().click();

  await expect(page).toHaveURL(/\?prefill=/);
  await expect(page.getByTestId('info-message')).toContainText('Setup duplicado desde');
  await expect(page.getByText('Seleccionados: 12')).toBeVisible();
  await expect(page.getByLabel('A New Hope')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Iniciar simulación' })).toBeEnabled();

  // Duplicating must not discard the live state of the saved match.
  await page.goto('/sessions');
  await page.getByRole('link', { name: 'Reanudar' }).first().click();
  await expect(page.getByTestId('feed-item').first()).toBeVisible();
  // A resumed match plays on by itself, so the turn can already be higher.
  expect(await getRuntimeTurn(page)).toBeGreaterThanOrEqual(expectedTurn);
});

test('HP-16 a saga match shows character names, not catalog ids', async ({ page }) => {
  await startSimulation(page, 'arena-hp16', '4x');
  await expect.poll(() => getRuntimeTurn(page), { timeout: 15000 }).toBeGreaterThanOrEqual(3);

  const main = page.getByRole('main');
  await expect(main.getByRole('listitem').filter({ hasText: 'Luke Skywalker' }).first()).toBeVisible();
  await expect(main).not.toContainText(/\bsw-[a-z0-9]+/);
});

test('HP-06 turns autosave off and removes active runtime + match summary', async ({ page }) => {
  await startSimulation(page, 'arena-hp06');

  const runtimeMatchId = await getRuntimeMatchId(page);
  expect(runtimeMatchId).not.toBeNull();

  const matchesBefore = await getLocalMatchIds(page);
  expect(matchesBefore).toContain(runtimeMatchId);

  await page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('switch', { name: 'Guardar local' }).click();

  await expect(page.getByTestId('info-message')).toContainText(
    'Guardado local desactivado para la sesión actual.'
  );
  await expect.poll(() => page.evaluate((key) => window.localStorage.getItem(key), LOCAL_RUNTIME_STORAGE_KEY)).toBeNull();
  const matchesAfter = await getLocalMatchIds(page);
  expect(matchesAfter).not.toContain(runtimeMatchId);
});

test('HP-07 ignores corrupt runtime envelopes and reports unrecoverable state', async ({ page }) => {
  await startSimulation(page, 'arena-hp07');
  await page.evaluate(
    ([storageKey, value]) => {
      window.localStorage.setItem(storageKey, value);
    },
    [LOCAL_RUNTIME_STORAGE_KEY, '{bad-json']
  );

  await page.reload();

  await expect(page.getByText(/Setup cargado .* Simulación en vivo no disponible para ese id\./)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Simulador de Los Juegos del Hambre' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Feed narrativo' })).toHaveCount(0);
  await expect(page.getByTestId('kpi-turn')).toHaveCount(0);
});

test('HP-13 error messages use the theme error color', async ({ page }) => {
  await page.route('**/api/feedback', (route) => route.fulfill({ status: 500, body: '{}' }));
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // The mobile setup composer is a textarea too, so look inside the dialog only.
  const message = page.getByRole('dialog').locator('textarea');
  await clickUntilVisible(page.getByRole('button', { name: 'Ayuda' }), message);
  await message.fill('Un mensaje de prueba suficientemente largo');
  await page.getByRole('button', { name: 'Enviar' }).click();

  const error = page.getByText('No se pudo enviar el feedback.');
  await expect(error).toBeVisible();
  const errorColor = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'color-mix(in srgb, var(--destructive) 100%, transparent)';
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  await expect(error).toHaveCSS('color', errorColor);
});

test('HP-14 dark panels keep light text in a light theme', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    document.documentElement.dataset.lobbyTheme = 'neon-future';
  });

  await expect(page.locator('.dark-panel strong').first()).toHaveCSS('color', 'rgb(234, 236, 243)');
});

test('HP-08 advances through POST /api/matches/:id/turns/advance', async ({ page }) => {
  const analyticsRequests: { event: string | null; properties: Record<string, unknown> | null }[] = [];
  const forbiddenAnalyticsKeys = new Set(['seed', 'snapshot', 'snapshot_id', 'snapshot_content', 'roster_names']);

  page.on('request', (request) => {
    if (!request.url().includes('/i/v0/e/')) {
      return;
    }

    const payload = request.postDataJSON() as unknown;
    if (payload && typeof payload === 'object') {
      const value = payload as { event?: string; properties?: Record<string, unknown> };
      analyticsRequests.push({
        event: typeof value.event === 'string' ? value.event : null,
        properties: value.properties && typeof value.properties === 'object' ? value.properties : null
      });
    }
  });

  const advanceRequest = page.waitForRequest((request) => {
    return request.method() === 'POST' && /\/api\/matches\/[^/]+\/turns\/advance$/.test(request.url());
  });

  await startSimulation(page, 'arena-hp08', '1x');

  const request = await advanceRequest;
  const endpoint = new URL(request.url());
  expect(endpoint.pathname).toMatch(/^\/api\/matches\/[^/]+\/turns\/advance$/);
  expect(request.method()).toBe('POST');

  await page.waitForTimeout(1000);
  if (analyticsRequests.length > 0) {
    for (const requestData of analyticsRequests) {
      if (!requestData.properties) {
        continue;
      }

      for (const key of Object.keys(requestData.properties)) {
        expect(forbiddenAnalyticsKeys.has(key)).toBe(false);
      }
    }
  }
});

test('HP-09 each "Añadir" click adds a named tribute ready to rename', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  const nameInputs = page.getByRole('textbox', { name: /^Editar nombre/ });
  const addButton = page.getByRole('button', { name: 'Añadir' });

  await addButton.click();
  await addButton.click();
  await addButton.click();
  await expect(nameInputs).toHaveCount(3);
  await expect(nameInputs.nth(2)).toHaveValue('Tributo 3');
  await expect(nameInputs.nth(2)).toBeFocused();

  // The prefilled name is selected, so typing replaces it.
  await page.keyboard.type('Katniss');
  await expect(nameInputs.nth(2)).toHaveValue('Katniss');
  await page.keyboard.press('Enter');
  await expect(nameInputs).toHaveCount(4);
  await page.keyboard.type('Peeta');
  await expect(nameInputs.nth(3)).toHaveValue('Peeta');
});

test('HP-09b removing a tribute and adding another never repeats a default name', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  const nameInputs = page.getByRole('textbox', { name: /^Editar nombre/ });
  const addButton = page.getByRole('button', { name: 'Añadir' });

  await addButton.click();
  await addButton.click();
  await addButton.click();
  await page.getByRole('button', { name: 'Quitar Tributo 2' }).click();
  await addButton.click();

  await expect(nameInputs).toHaveCount(3);
  const names = await nameInputs.evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
  expect(new Set(names).size).toBe(3);
  expect(names).toEqual(['Tributo 1', 'Tributo 3', 'Tributo 4']);
});

test('HP-12 the reset roster dialog has an opaque background', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  await page.getByRole('button', { name: 'Añadir' }).click();
  await page.keyboard.type('Katniss');
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();

  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  const panelColor = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--panel)';
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  });
  expect(panelColor).not.toBe('rgba(0, 0, 0, 0)');
  await expect(dialog).toHaveCSS('background-color', panelColor);
});

// Headless Chromium identifies itself as HeadlessChrome, which the middleware treats as a bot.
// `next dev` normalizes 127.0.0.1 to localhost in redirects; use localhost so cookies stay on one host.
const LANGUAGE_BASE_URL = 'http://localhost:3100';
const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function localeCookie(page: Page, name: string) {
  const cookies = await page.context().cookies();
  return cookies.find((cookie) => cookie.name === name)?.value ?? null;
}

test.describe('language routing (en)', () => {
  test.use({ locale: 'en-US', userAgent: DESKTOP_CHROME_UA, baseURL: LANGUAGE_BASE_URL });

  test('HP-10 English browsers land on /en and can switch back to Spanish', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.getByRole('heading', { name: 'Match setup' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.getByTestId('language-switcher').getByRole('link', { name: 'Español' }).click();
    await expect(page.getByRole('heading', { name: 'Setup de partida' })).toBeVisible();
    await expect.poll(() => localeCookie(page, 'hg_locale'), { timeout: 15000 }).toBe('es');

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Setup de partida' })).toBeVisible();
    await expect(page).not.toHaveURL(/\/en$/);
  });
});

test.describe('language routing (unsupported)', () => {
  test.use({ locale: 'de-DE', userAgent: DESKTOP_CHROME_UA, baseURL: LANGUAGE_BASE_URL });

  test('HP-11 unsupported browser languages fall back to English', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.getByRole('heading', { name: 'Match setup' })).toBeVisible();
    // The client consumes the flag cookie when it reports the unsupported language.
    await expect
      .poll(() => localeCookie(page, 'hg_unsupported_lang'), { timeout: 15000 })
      .toBeNull();
  });
});
