import { expect, test, type Page } from '@playwright/test';
import { open, tap, waitScene, SCENES } from './activity';
import { fixtureFor, fixtureManifest, serveAudioFixtures, serveLongSound } from './audioFixtures';
import { contextState, installAudioSpy, matchesFixture, readSpy } from './audioSpy';

const ANIMALS: [id: string, name: string][] = [
  ['dog', 'Perro'],
  ['cat', 'Gato'],
  ['cow', 'Vaca'],
  ['pig', 'Cerdo'],
  ['duck', 'Pato'],
  ['sheep', 'Oveja'],
  ['horse', 'Caballo'],
  ['rooster', 'Gallo'],
  ['donkey', 'Burro'],
  ['frog', 'Rana'],
  ['lion', 'León'],
  ['elephant', 'Elefante'],
  ['monkey', 'Mono'],
  ['bee', 'Abeja'],
  ['chick', 'Pollito'],
];

/** Ningún test puede haber sintetizado audio ni usado la voz del navegador. */
const expectNoSynthesis = async (page: Page) => {
  const log = await readSpy(page);
  expect(log.oscillators, 'osciladores (tonos sintéticos)').toBe(0);
  expect(log.speech, 'speechSynthesis').toBe(0);
};

test.describe('audio real: tocar un animal ⇢ MP3 de su onomatopeya', () => {
  test.beforeEach(async ({ page }) => {
    await installAudioSpy(page);
    await serveAudioFixtures(page);
  });

  test('antes de la interacción no se crea ningún AudioContext (política de autoplay)', async ({
    page,
  }) => {
    const warnings: string[] = [];
    page.on('console', (m) => {
      if (m.text().includes('GL Driver Message')) return;
      if (m.type() === 'warning' || m.type() === 'error') warnings.push(m.text());
    });
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await expect(page.getByRole('button', { name: 'Escuchar Vaca' })).toBeVisible();
    await page.waitForTimeout(500);
    expect((await readSpy(page)).contexts).toBe(0);
    expect(warnings).toEqual([]);
  });

  test('el primer toque desbloquea el audio: el contexto pasa a «running»', async ({ page }) => {
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await tap(page, 'cow');
    await expect.poll(() => contextState(page)).toBe('running');
    expect((await readSpy(page)).contexts).toBe(1);
  });

  for (const [id, name] of ANIMALS) {
    test(`tocar ${name} reproduce el archivo de an_${id}_onoma`, async ({ page }) => {
      await open(page, '/play/animals-explore');
      await waitScene(page, SCENES.explore);
      await tap(page, id);
      await expect(page.getByTestId('activity')).toHaveAttribute('data-last-tap', id);
      await expect.poll(async () => (await readSpy(page)).sources.length).toBe(1);

      const log = await readSpy(page);
      expect(
        matchesFixture(log.sources[0]!, fixtureFor(`an_${id}_onoma`)),
        JSON.stringify(log.sources[0]),
      ).toBe(true);
      await expectNoSynthesis(page);
    });
  }

  test('cada animal suena distinto: las huellas de los 15 archivos no coinciden entre sí', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    for (const [i, [id]] of ANIMALS.entries()) {
      await tap(page, id);
      await expect.poll(async () => (await readSpy(page)).sources.length).toBe(i + 1);
      await page.waitForTimeout(450); // bloqueo de 400 ms tras un toque válido
    }
    const log = await readSpy(page);
    const prints = new Set(
      log.sources.map((s) => `${Math.round(s.hz / 20)}/${Math.round(s.duration * 10)}`),
    );
    expect(prints.size).toBe(ANIMALS.length);
    for (const [i, [id]] of ANIMALS.entries())
      expect(matchesFixture(log.sources[i]!, fixtureFor(`an_${id}_onoma`)), id).toBe(true);
  });

  test('un sonido nuevo cancela el anterior (solo suena uno)', async ({ page }) => {
    await serveLongSound(page, 'an_frog_onoma'); // sigue sonando al llegar el 2.º toque
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await tap(page, 'frog');
    await expect.poll(async () => (await readSpy(page)).sources.length).toBe(1);
    await page.waitForTimeout(450);
    await tap(page, 'dog');
    await expect.poll(async () => (await readSpy(page)).sources.length).toBe(2);

    await expect.poll(async () => (await readSpy(page)).stops).toBeGreaterThanOrEqual(1);
    const log = await readSpy(page);
    expect(matchesFixture(log.sources[1]!, fixtureFor('an_dog_onoma'))).toBe(true);
  });

  test('al salir de la pantalla se corta el sonido', async ({ page }) => {
    await serveLongSound(page, 'an_frog_onoma');
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await tap(page, 'frog');
    await expect.poll(async () => (await readSpy(page)).sources.length).toBe(1);
    const stopsBefore = (await readSpy(page)).stops;
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect(page.getByRole('heading', { name: 'El mundo de los animales' })).toBeVisible();
    await expect.poll(async () => (await readSpy(page)).stops).toBeGreaterThan(stopsBefore);
  });

  test('«Sonidos de animales» desactivado en Configuración: no suena', async ({ page }) => {
    await open(page, '/');
    await page.getByRole('button', { name: 'Configuración' }).click();
    await page.getByRole('switch', { name: 'Sonidos de animales' }).click();
    await page.getByRole('button', { name: 'Cerrar' }).click();
    await page.evaluate(() => {
      window.location.hash = '#/play/animals-explore';
    });
    await waitScene(page, SCENES.explore);
    await tap(page, 'cow');
    await page.waitForTimeout(400);
    expect((await readSpy(page)).sources).toHaveLength(0);
  });

  test('frutas: «Escuchar Mango» reproduce el nombre grabado (fr_mango_name)', async ({ page }) => {
    await open(page, '/play/fruits-explore');
    await page.getByRole('button', { name: 'Escuchar Mango' }).click();
    await expect.poll(async () => (await readSpy(page)).sources.length).toBe(1);
    expect(matchesFixture((await readSpy(page)).sources[0]!, fixtureFor('fr_mango_name'))).toBe(
      true,
    );
  });

  test('frutas: la pista de «¿Dónde está la fruta?» reproduce su narración', async ({ page }) => {
    await open(page, '/play/fruits-guess');
    await page.getByRole('button', { name: 'Escuchar pista' }).click();
    await expect.poll(async () => (await readSpy(page)).sources.length).toBe(1);
    expect(matchesFixture((await readSpy(page)).sources[0]!, fixtureFor('fr_apple_nA'))).toBe(true);
    await expectNoSynthesis(page);
  });

  test('con CSP estricta: sin errores de consola al reproducir', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.text().includes('GL Driver Message')) return;
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await tap(page, 'cow');
    await expect.poll(async () => (await readSpy(page)).sources.length).toBe(1);
    expect(errors).toEqual([]);
  });

  test('solo se piden archivos locales de audio (mismo origen)', async ({ page, baseURL }) => {
    const origin = new URL(baseURL ?? '').origin;
    const external: string[] = [];
    page.on('request', (r) => {
      const u = r.url();
      if (!u.startsWith('data:') && !u.startsWith('blob:') && new URL(u).origin !== origin)
        external.push(u);
    });
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await tap(page, 'cow');
    await page.waitForTimeout(300);
    expect(external).toEqual([]);
  });
});

test.describe('audio faltante (sin grabaciones reales)', () => {
  test('sin archivos, tocar un animal NO suena y se declara el audio faltante', async ({
    page,
  }) => {
    await installAudioSpy(page);
    // Sin serveAudioFixtures: la app real no tiene MP3 (vite preview responde HTML para rutas inexistentes).
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await tap(page, 'cow');
    await expect(page.getByTestId('activity')).toHaveAttribute('data-last-audio', 'missing');

    const log = await readSpy(page);
    expect(log.sources).toHaveLength(0);
    await expectNoSynthesis(page);
  });
});

test.describe('infraestructura de Phaser: Boot → Preload → Main', () => {
  test('precarga el audio con los fixtures, informa lo que falta y llega a MainScene', async ({
    page,
  }) => {
    await installAudioSpy(page);
    const { requested } = await serveAudioFixtures(page);
    await page.goto('/#/dev/engine');
    const main = page.locator('main[data-scene="MainScene"]');
    await expect(main).toBeVisible();
    await expect(main).toHaveAttribute('data-preload', 'done');

    // 63 declarados − los que tienen fixture = faltantes, declarados (no bloquean).
    const missing = await main.getAttribute('data-preload-missing');
    expect(Number(missing)).toBe(63 - fixtureManifest().length);
    expect(new Set(requested).size).toBe(63);
    await expect(page.locator('#game-container canvas')).toHaveCount(1);

    // La precarga decodifica sin crear AudioContext y Phaser no abre el suyo (noAudio).
    expect((await readSpy(page)).contexts).toBe(0);
    await expectNoSynthesis(page);
  });

  test('sin ningún MP3, la precarga termina igualmente y declara los 63 faltantes', async ({
    page,
  }) => {
    await page.goto('/#/dev/engine');
    const main = page.locator('main[data-scene="MainScene"]');
    await expect(main).toBeVisible();
    await expect(main).toHaveAttribute('data-preload-missing', '63');
  });

  test('salir de la ruta destruye el motor y corta el audio; volver no duplica', async ({
    page,
  }) => {
    await installAudioSpy(page);
    await serveAudioFixtures(page);
    await page.goto('/#/dev/engine');
    await expect(page.locator('main[data-scene="MainScene"]')).toBeVisible();
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect.poll(() => page.locator('canvas').count()).toBe(0);
    await page.evaluate(() => {
      window.location.hash = '#/dev/engine';
    });
    await expect(page.locator('main[data-scene="MainScene"]')).toBeVisible();
    expect(await page.locator('canvas').count()).toBe(1);
  });
});
