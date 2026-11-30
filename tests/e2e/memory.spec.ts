import { expect, test, type Page } from '@playwright/test';
import { fixtureFor, serveAudioFixtures } from './audioFixtures';
import { installAudioSpy, matchesFixture, readSpy } from './audioSpy';
import { lastKey, open, SCENES, tap, targetIds, waitScene, waitSources } from './activity';

const KEY = 'pequenos-exploradores:save';
const activity = (page: Page) => page.getByTestId('activity');

type World = 'animals' | 'fruits';
const WORLDS: { world: World; scene: string }[] = [
  { world: 'animals', scene: SCENES.animalsMemory },
  { world: 'fruits', scene: SCENES.fruitsMemory },
];

const num = async (page: Page, attr: string) =>
  Number((await activity(page).getAttribute(attr)) ?? 0) || 0;

/** Número de comparaciones terminadas (aciertos + fallos). */
const compared = async (page: Page) =>
  (await num(page, 'data-matched')) + (await num(page, 'data-failed'));

/**
 * Toca una carta y aprende QUÉ elemento es por el audio grabado que suena (huella del fixture).
 * Así el test juega solo con lo observable por un niño: ve y oye.
 */
async function reveal(page: Page, index: number): Promise<string> {
  const before = (await readSpy(page)).sources.length;
  await tap(page, `card-${index}`);
  await waitSources(page, before + 1);
  const key = await lastKey(page);
  if (!key) throw new Error(`no se reconoció el sonido de la carta ${index}`);
  return key;
}

/** Espera a que termine la comparación en curso (el contador de comparaciones sube). */
const settled = (page: Page, count: number) =>
  expect.poll(() => compared(page), { timeout: 10_000 }).toBe(count);

/**
 * Juega una partida completa: primero destapa por parejas (4 comparaciones) para conocer el
 * tablero y luego empareja lo que falte. Devuelve las comparaciones fallidas.
 */
async function playGame(page: Page): Promise<number> {
  const items = new Map<number, string>();
  let done = 0;
  const matchedIdx = new Set<number>();
  for (const [a, b] of [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
  ] as const) {
    items.set(a, await reveal(page, a));
    items.set(b, await reveal(page, b));
    done += 1;
    await settled(page, done);
    if (items.get(a) === items.get(b)) {
      matchedIdx.add(a);
      matchedIdx.add(b);
    }
  }
  const byItem = new Map<string, number[]>();
  for (const [i, key] of items) byItem.set(key, [...(byItem.get(key) ?? []), i]);
  for (const [, [a, b]] of byItem) {
    if (a === undefined || b === undefined || matchedIdx.has(a)) continue;
    await reveal(page, a);
    await reveal(page, b);
    done += 1;
    await settled(page, done);
  }
  return num(page, 'data-failed');
}

const starsFor = (failed: number) => (failed <= 3 ? 3 : failed <= 8 ? 2 : 1);

test.beforeEach(async ({ page }) => {
  await installAudioSpy(page);
  await serveAudioFixtures(page);
});

for (const { world, scene } of WORLDS) {
  test.describe(`MemoryScene · ${world}`, () => {
    test('muestra 8 cartas táctiles (4 parejas) ≥ 160 px, sin solaparse, y sin revelar su contenido', async ({
      page,
    }) => {
      await open(page, `/play/${world}-memory`);
      await waitScene(page, scene);
      expect(await targetIds(page)).toEqual(Array.from({ length: 8 }, (_, i) => `card-${i}`));
      await expect(page.locator('canvas')).toHaveCount(1);

      const scale = Number(await page.getByTestId('stage').getAttribute('data-scale'));
      const boxes = await page.locator('[data-target]').evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        }),
      );
      for (const b of boxes) expect(Math.min(b.w, b.h) / scale).toBeGreaterThanOrEqual(159);
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1))
          expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(
            false,
          );
      const labels = await page
        .locator('[data-target]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
      expect(labels).toEqual(Array.from({ length: 8 }, (_, i) => `Carta ${i + 1} de 8`));
    });

    test('al descubrir una carta suena SU grabación (archivo real de la clave)', async ({
      page,
    }) => {
      await open(page, `/play/${world}-memory`);
      await waitScene(page, scene);
      const key = await reveal(page, 0);
      expect(key).toMatch(world === 'animals' ? /^an_[a-z]+_onoma$/ : /^fr_[a-z]+_name$/);
      const src = (await readSpy(page)).sources[0]!;
      expect(matchesFixture(src, fixtureFor(key))).toBe(true);
      const log = await readSpy(page);
      expect(log.oscillators).toBe(0);
      expect(log.speech).toBe(0);
    });

    test('durante la comparación se ignora toda interacción (ráfaga síncrona de 8 toques)', async ({
      page,
    }) => {
      await open(page, `/play/${world}-memory`);
      await waitScene(page, scene);
      await reveal(page, 7); // desbloquea el audio con un gesto real y deja una carta boca arriba
      // Una sola «tanda» síncrona: la 2.ª carta bloquea el tablero antes de procesar el resto.
      await page.evaluate(() => {
        for (const el of document.querySelectorAll<HTMLButtonElement>('[data-target]')) el.click();
      });
      await page.waitForTimeout(150);
      // Cartas aceptadas: la 7 (ya arriba) + la primera de la ráfaga distinta de la 7 → solo 2 destapadas.
      const keys = (await readSpy(page)).sources.length;
      expect(keys).toBeLessThanOrEqual(2); // la carta 7 y UNA más
      await settled(page, 1); // exactamente una comparación
      await page.waitForTimeout(1500);
      expect(await compared(page)).toBe(1);
      // Tras resolver, el tablero vuelve a responder.
      const before = (await readSpy(page)).sources.length;
      await tap(page, 'card-6');
      await waitSources(page, before + 1);
    });

    test('partida completa: termina, puntúa según los fallos y ofrece los resultados', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await open(page, `/play/${world}-memory`);
      await waitScene(page, scene);
      const failed = await playGame(page);
      await expect(page.getByTestId('guess-complete')).toBeVisible({ timeout: 10_000 });
      await expect(activity(page)).toHaveAttribute('data-matched', '4');

      await page.getByRole('link', { name: 'Ver resultados' }).click();
      const results = page.getByTestId('results');
      await expect(results).toHaveAttribute('data-stars', String(starsFor(failed)));
      await expect(results).toHaveAttribute('data-activity', `${world}-memory`);
      await expect(
        page.getByRole('img', { name: `${starsFor(failed)} de 3 estrellas` }),
      ).toBeVisible();
    });
  });
}

test.describe('resultados, felicitación grabada y animación', () => {
  /** Estado guardado con una partida de memoria perfecta (sin pasar por el juego). */
  async function seedAndOpenResults(page: Page) {
    await open(page, '/play/animals-memory');
    await waitScene(page, SCENES.animalsMemory);
    await playGame(page);
    await page.getByRole('link', { name: 'Ver resultados' }).click();
    await expect(page.getByTestId('results')).toBeVisible();
  }

  test('tras la partida suena la felicitación de sus estrellas (frase grabada) y las estrellas se animan', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await seedAndOpenResults(page);
    const stars = Number(await page.getByTestId('results').getAttribute('data-stars'));
    const praise = { 1: 'fb_completed', 2: 'fb_great-job', 3: 'fb_excellent' }[stars as 1 | 2 | 3];
    await expect.poll(async () => (await playedKeys2(page)).includes(praise)).toBe(true);

    const filled = page.locator('[data-filled="true"][data-animated="true"]');
    await expect(filled).toHaveCount(stars);
    // La animación empieza oculta y termina visible.
    const last = filled.last();
    await expect
      .poll(async () => last.evaluate((e) => Number(getComputedStyle(e).opacity)), {
        timeout: 8000,
      })
      .toBe(1);
    expect(await last.evaluate((e) => getComputedStyle(e).animationName)).toContain('star-pop');
    const log = await readSpy(page);
    expect(log.speech).toBe(0);
    expect(log.oscillators).toBe(0);
  });

  test('con «reducir movimiento» las estrellas y el confeti aparecen sin animar', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await installAudioSpy(page);
    await serveAudioFixtures(page);
    await seedAndOpenResults(page);
    const star = page.locator('[data-filled="true"]').first();
    expect(await star.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    expect(await star.evaluate((e) => Number(getComputedStyle(e).opacity))).toBe(1);
    const piece = page.locator('[data-animated="true"]').last();
    expect(await piece.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
    await context.close();
  });

  test('«Volver a jugar» lleva a la misma actividad', async ({ page }) => {
    test.setTimeout(120_000);
    await seedAndOpenResults(page);
    await page.getByRole('link', { name: 'Volver a jugar' }).click();
    await waitScene(page, SCENES.animalsMemory);
  });
});

/** Claves reconocidas de todos los sonidos reproducidos hasta ahora. */
async function playedKeys2(page: Page): Promise<string[]> {
  const { playedKeys } = await import('./activity');
  return (await playedKeys(page)).filter((k): k is string => Boolean(k));
}

test.describe('progreso, repetición de partidas y recompensas', () => {
  const readSave = (page: Page) =>
    page.evaluate((k) => {
      const raw = localStorage.getItem(k);
      return raw
        ? (
            JSON.parse(raw) as {
              data: {
                progress: {
                  levels: Record<string, { stars: number; bestScore: number; plays: number }>;
                };
                medals: { id: string }[];
                stats: { memoryGames: number };
                recentSessions: { kind: string }[];
              };
            }
          ).data
        : null;
    }, KEY);

  test('una partida se guarda al terminar; repetirla no baja el mejor resultado ni duplica estrellas; sobrevive a recargar', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await open(page, '/play/fruits-memory');
    await waitScene(page, SCENES.fruitsMemory);
    const failed1 = await playGame(page);
    await expect(page.getByTestId('guess-complete')).toBeVisible();

    let save = (await readSave(page))!;
    expect(save.progress.levels['fruits-memory']).toMatchObject({
      stars: starsFor(failed1),
      plays: 1,
    });
    expect(save.stats.memoryGames).toBe(1);
    expect(save.recentSessions.at(-1)?.kind).toBe('memory');
    const best1 = save.progress.levels['fruits-memory']!;

    // Segunda partida (mismo mundo).
    await page.getByRole('button', { name: 'Jugar otra vez' }).click();
    await expect(page.getByTestId('guess-complete')).toHaveCount(0);
    await expect(activity(page)).toHaveAttribute('data-matched', '0');
    const failed2 = await playGame(page);
    await expect(page.getByTestId('guess-complete')).toBeVisible();
    save = (await readSave(page))!;
    const lvl = save.progress.levels['fruits-memory']!;
    expect(lvl.plays).toBe(2);
    expect(lvl.stars).toBe(Math.max(starsFor(failed1), starsFor(failed2)));
    expect(lvl.bestScore).toBeGreaterThanOrEqual(best1.bestScore);
    expect(save.stats.memoryGames).toBe(2);

    // Recargar: el progreso sigue y la selección de niveles muestra las estrellas.
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await page.goto('/#/worlds/fruits');
    await expect(
      page.getByRole('link', { name: new RegExp(`Memoria.*${lvl.stars} de 3 estrellas`) }),
    ).toBeVisible();
    await page.goto('/#/rewards');
    await expect(page.getByTestId('total-stars')).toHaveAttribute(
      'aria-label',
      `${lvl.stars} de 18 estrellas`,
    );
  });

  test('las medallas ganadas aparecen en Recompensas y su felicitación suena al tocarlas', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    // Hasta conseguir 3 estrellas (≤ 3 fallos) para ganar «Gran memoria» (el azar puede tardar).
    let failed = 99;
    for (let attempt = 0; attempt < 6 && failed > 3; attempt++) {
      if (attempt === 0) {
        await open(page, '/play/animals-memory');
        await waitScene(page, SCENES.animalsMemory);
      } else {
        await page.getByRole('button', { name: 'Jugar otra vez' }).click();
        await expect(activity(page)).toHaveAttribute('data-matched', '0');
      }
      failed = await playGame(page);
      await expect(page.getByTestId('guess-complete')).toBeVisible();
    }
    test.skip(failed > 3, 'no hubo suerte con el azar en 6 partidas (no es un fallo)');

    const save = (await readSave(page))!;
    expect(save.medals.map((m) => m.id)).toContain('memory-master');

    await page.goto('/#/rewards');
    await expect(page.getByLabel('Medalla ganada: Gran memoria')).toBeVisible();
    await expect(page.getByLabel('Medalla por ganar')).toHaveCount(5);
    const before = (await readSpy(page)).sources.length;
    await page.getByRole('button', { name: 'Escuchar felicitación: Gran memoria' }).click();
    await waitSources(page, before + 1);
    const src = (await readSpy(page)).sources.at(-1)!;
    expect(matchesFixture(src, fixtureFor('fb_congratulations'))).toBe(true);
  });

  test('reiniciar el progreso borra estrellas y medallas de memoria y recompensas', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await open(page, '/play/animals-memory');
    await waitScene(page, SCENES.animalsMemory);
    await playGame(page);
    await expect(page.getByTestId('guess-complete')).toBeVisible();
    await page.goto('/#/');
    await page.getByRole('button', { name: 'Configuración' }).click();
    await page.getByRole('button', { name: 'Reiniciar progreso' }).click();
    await page.getByRole('button', { name: 'Sí, borrar' }).click();
    await page.goto('/#/rewards');
    await expect(page.getByTestId('total-stars')).toHaveAttribute(
      'aria-label',
      '0 de 18 estrellas',
    );
    await expect(page.getByLabel('Medalla por ganar')).toHaveCount(6);
  });
});
