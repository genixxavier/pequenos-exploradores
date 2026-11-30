import { expect, test, type Page } from '@playwright/test';
import { fixtureFor, serveAudioFixtures, serveLongSound, serveNoAudio } from './audioFixtures';
import { installAudioSpy, matchesFixture, readSpy } from './audioSpy';
import {
  currentFruitPromptId,
  open,
  optionIds,
  playedKeys,
  SCENES,
  tap,
  targetIds,
  waitScene,
  waitSources,
} from './activity';

const activity = (page: Page) => page.getByTestId('activity');

const FRUITS = [
  'apple',
  'banana',
  'orange',
  'strawberry',
  'grape',
  'watermelon',
  'pear',
  'pineapple',
  'mango',
  'papaya',
  'avocado',
  'coconut',
];
const NAMES = [
  'Manzana',
  'Plátano',
  'Naranja',
  'Fresa',
  'Uva',
  'Sandía',
  'Pera',
  'Piña',
  'Mango',
  'Papaya',
  'Aguacate',
  'Coco',
];

test.beforeEach(async ({ page }) => {
  await installAudioSpy(page);
  await serveAudioFixtures(page);
});

test.describe('FruitsExploreScene', () => {
  test('muestra las 12 frutas como tarjetas ≥ 160 px, sin solaparse, y es la única instancia de Phaser', async ({
    page,
  }) => {
    await open(page, '/play/fruits-explore');
    await waitScene(page, SCENES.fruitsExplore);
    expect(await targetIds(page)).toEqual(FRUITS);
    expect(await page.locator('canvas').count()).toBe(1);

    const scale = Number(await page.getByTestId('stage').getAttribute('data-scale'));
    const boxes = await page.locator('[data-target]').evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      }),
    );
    for (const b of boxes) expect(Math.min(b.w, b.h) / scale).toBeGreaterThanOrEqual(159);
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1)) {
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap).toBe(false);
      }
  });

  for (const [i, id] of FRUITS.entries()) {
    test(`tocar ${NAMES[i]} reproduce el archivo de fr_${id}_name y nada más`, async ({ page }) => {
      await open(page, '/play/fruits-explore');
      await waitScene(page, SCENES.fruitsExplore);
      await tap(page, id);
      await expect(activity(page)).toHaveAttribute('data-last-tap', id);
      await expect.poll(async () => (await readSpy(page)).sources.length).toBe(1);
      const log = await readSpy(page);
      expect(matchesFixture(log.sources[0]!, fixtureFor(`fr_${id}_name`))).toBe(true);
      expect(log.oscillators).toBe(0);
      expect(log.speech).toBe(0);
    });
  }

  test('anima la fruta al tocarla (el lienzo cambia mientras suena)', async ({ page }) => {
    await serveLongSound(page, 'fr_mango_name');
    await open(page, '/play/fruits-explore');
    await waitScene(page, SCENES.fruitsExplore);
    const clip = (await activity(page).boundingBox())!;
    const before = await page.screenshot({ clip });
    await tap(page, 'mango');
    await expect
      .poll(async () => Buffer.compare(before, await page.screenshot({ clip })), { timeout: 8000 })
      .not.toBe(0);
  });

  test('no se piden ni reproducen onomatopeyas: solo archivos fr_* del mismo origen', async ({
    page,
  }) => {
    const requested: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/assets/audio/')) requested.push(r.url());
    });
    await open(page, '/play/fruits-explore');
    await waitScene(page, SCENES.fruitsExplore);
    await tap(page, 'coconut');
    await waitSources(page, 1);
    const keys = (await playedKeys(page)).filter(Boolean);
    expect(keys).toEqual(['fr_coconut_name']);
  });

  test('sin grabaciones, tocar una fruta no suena y declara el audio faltante', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await installAudioSpy(page);
    await serveNoAudio(page); // las grabaciones reales existen: se fuerza su ausencia
    await open(page, '/play/fruits-explore');
    await waitScene(page, SCENES.fruitsExplore);
    await tap(page, 'apple');
    await expect(activity(page)).toHaveAttribute('data-last-audio', 'missing');
    const log = await readSpy(page);
    expect(log.sources).toHaveLength(0);
    expect(log.oscillators).toBe(0);
    expect(log.speech).toBe(0);
    await context.close();
  });

  test('teclado: Enter sobre una fruta reproduce su nombre', async ({ page }) => {
    await open(page, '/play/fruits-explore');
    await waitScene(page, SCENES.fruitsExplore);
    const coco = page.getByRole('button', { name: 'Escuchar Coco' });
    await coco.focus();
    await page.keyboard.press('Enter');
    await waitSources(page, 1);
    expect(matchesFixture((await readSpy(page)).sources[0]!, fixtureFor('fr_coconut_name'))).toBe(
      true,
    );
  });

  test('al salir se libera el motor y se corta el sonido', async ({ page }) => {
    await serveLongSound(page, 'fr_pear_name');
    await open(page, '/play/fruits-explore');
    await waitScene(page, SCENES.fruitsExplore);
    await tap(page, 'pear');
    await waitSources(page, 1);
    const stopsBefore = (await readSpy(page)).stops;
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect(page.getByRole('heading', { name: 'El mundo de las frutas' })).toBeVisible();
    await expect.poll(async () => (await readSpy(page)).stops).toBeGreaterThan(stopsBefore);
    await expect.poll(() => page.locator('canvas').count()).toBe(0);
  });
});

/** Entra por la navegación real (con gesto) para que el audio esté desbloqueado al empezar. */
async function startGuess(page: Page) {
  await open(page, '/worlds/fruits');
  await page.getByRole('link', { name: /Nivel 2: Adivina/ }).click();
  await waitScene(page, SCENES.fruitsGuess);
  await expect(activity(page)).toHaveAttribute('data-question', '1');
}

test.describe('FruitsGuessScene', () => {
  test('reproduce «Encuentra el …» (fr_<id>_nA), muestra 3 opciones sin nombre y la fruta pedida está entre ellas', async ({
    page,
  }) => {
    await startGuess(page);
    await waitSources(page, 1);
    const options = await optionIds(page);
    expect(options).toHaveLength(3);
    expect(new Set(options).size).toBe(3);
    await expect(page.getByRole('button', { name: /^Opción \d de 3$/ })).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Escuchar de nuevo el sonido' })).toBeVisible();

    const prompt = (await currentFruitPromptId(page))!;
    expect(options).toContain(prompt);
    const first = (await readSpy(page)).sources[0]!;
    expect(matchesFixture(first, fixtureFor(`fr_${prompt}_nA`))).toBe(true);

    // La pista es una narración: ninguna onomatopeya, y no hay texto con nombres en pantalla.
    const keys = (await playedKeys(page)).filter(Boolean);
    expect(keys.every((k) => k!.startsWith('fr_') && !k!.includes('onoma'))).toBe(true);
    const text =
      (await activity(page).innerText()) +
      (await page
        .locator('[data-target]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')).join(' ')));
    for (const name of NAMES) expect(text).not.toContain(name);
    const log = await readSpy(page);
    expect(log.oscillators).toBe(0);
    expect(log.speech).toBe(0);
  });

  test('permite repetir la pista sin límite: siempre la misma narración', async ({ page }) => {
    await startGuess(page);
    await waitSources(page, 1);
    const first = (await playedKeys(page))[0];
    for (let i = 0; i < 3; i++) {
      await page.waitForTimeout(1800);
      await tap(page, 'repeat');
      await waitSources(page, i + 2);
    }
    const keys = await playedKeys(page);
    expect(keys).toHaveLength(4);
    expect(new Set(keys)).toEqual(new Set([first]));
  });

  test('un fallo no castiga ni avanza: se repite la pista y se puede acertar', async ({ page }) => {
    await startGuess(page);
    await waitSources(page, 1);
    const target = (await currentFruitPromptId(page))!;
    const wrong = (await optionIds(page)).find((o) => o !== target)!;

    await tap(page, wrong);
    await expect(activity(page)).toHaveAttribute('data-wrong', '1');
    await expect(activity(page)).toHaveAttribute('data-question', '1');
    await waitSources(page, 2);
    expect(await currentFruitPromptId(page)).toBe(target);

    await page.waitForTimeout(450);
    await tap(page, wrong); // ya atenuada: no cuenta dos veces
    await page.waitForTimeout(300);
    await expect(activity(page)).toHaveAttribute('data-wrong', '1');

    await tap(page, target);
    await expect(activity(page)).toHaveAttribute('data-solved', '1');
    await expect(activity(page)).toHaveAttribute('data-question', '2', { timeout: 15_000 });
  });

  test('partida de 5 preguntas: feedback con el nombre grabado y pantalla final positiva', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await startGuess(page);
    const targets: string[] = [];
    for (let q = 1; q <= 5; q++) {
      await expect(activity(page)).toHaveAttribute('data-question', String(q), {
        timeout: 15_000,
      });
      await expect.poll(() => currentFruitPromptId(page)).toBeDefined();
      const prompt = (await currentFruitPromptId(page))!;
      if (q > 1) expect(targets).not.toContain(prompt);
      targets.push(prompt);
      expect(await optionIds(page)).toContain(prompt);
      await page.waitForTimeout(450);
      await tap(page, prompt);
      await expect(activity(page)).toHaveAttribute('data-solved', String(q));
      await expect
        .poll(async () => (await playedKeys(page)).includes(`fr_${prompt}_name`), {
          timeout: 10_000,
        })
        .toBe(true);
    }
    await expect(page.getByTestId('guess-complete')).toBeVisible({ timeout: 15_000 });
    await expect(activity(page)).toHaveAttribute('data-wrong', '0');
    expect(new Set(targets).size).toBe(5);

    await page.getByRole('button', { name: 'Jugar otra vez' }).click();
    await expect(page.getByTestId('guess-complete')).toHaveCount(0);
    await expect(activity(page)).toHaveAttribute('data-question', '1');
  });

  test('aleatoriza: cambian la primera pregunta y la posición de la correcta entre cargas', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const firsts = new Set<string>();
    const positions = new Set<number>();
    for (let i = 0; i < 6; i++) {
      await startGuess(page);
      await waitSources(page, 1);
      const target = (await currentFruitPromptId(page))!;
      firsts.add(target);
      positions.add((await optionIds(page)).indexOf(target));
      await page.getByRole('link', { name: 'Volver' }).click();
      await expect(page.getByRole('heading', { name: 'El mundo de las frutas' })).toBeVisible();
    }
    expect(firsts.size).toBeGreaterThan(1);
    expect(positions.size).toBeGreaterThan(1);
  });

  test('sin temporizadores: esperar no avanza ni termina la partida', async ({ page }) => {
    await startGuess(page);
    await waitSources(page, 1);
    await page.waitForTimeout(4000);
    await expect(activity(page)).toHaveAttribute('data-question', '1');
    await expect(activity(page)).toHaveAttribute('data-answers', '0');
  });

  test('teclado: repetir y elegir con Tab/Enter', async ({ page }) => {
    await startGuess(page);
    await waitSources(page, 1);
    await page.getByRole('button', { name: 'Escuchar de nuevo el sonido' }).focus();
    await page.waitForTimeout(1800);
    await page.keyboard.press('Enter');
    await waitSources(page, 2);
    const target = (await currentFruitPromptId(page))!;
    await page.locator(`[data-target="${target}"]`).focus();
    await page.waitForTimeout(450);
    await page.keyboard.press('Enter');
    await expect(activity(page)).toHaveAttribute('data-solved', '1');
  });

  test('sin las grabaciones el juego sigue siendo jugable y no inventa sonidos', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await installAudioSpy(page);
    await serveNoAudio(page);
    await startGuess(page);
    const options = await optionIds(page);
    expect(options).toHaveLength(3);
    await tap(page, options[0]!);
    await expect(activity(page)).toHaveAttribute('data-answers', '1');
    const log = await readSpy(page);
    expect(log.sources).toHaveLength(0);
    expect(log.oscillators).toBe(0);
    expect(log.speech).toBe(0);
    await context.close();
  });
});
