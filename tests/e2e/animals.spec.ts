import { expect, test, type Page } from '@playwright/test';
import { fixtureFor, serveAudioFixtures, serveLongSound, serveNoAudio } from './audioFixtures';
import { installAudioSpy, matchesFixture, readSpy } from './audioSpy';
import {
  currentPromptId,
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

test.beforeEach(async ({ page }) => {
  await installAudioSpy(page);
  await serveAudioFixtures(page);
});

test.describe('AnimalsExploreScene', () => {
  test('muestra los 15 animales como tarjetas táctiles ≥ 160 px, sin solaparse', async ({
    page,
  }) => {
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    expect(await targetIds(page)).toHaveLength(15);
    await expect(page.locator('#game-container canvas')).toHaveCount(1);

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

  test('el toque en el lienzo reproduce la onomatopeya y anima (el lienzo cambia al tocar)', async ({
    page,
  }) => {
    await serveLongSound(page, 'an_cow_onoma'); // el anillo «sonando» dura lo suficiente
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    const clip = (await activity(page).boundingBox())!;
    const before = await page.screenshot({ clip });
    await tap(page, 'cow');
    // Mientras se anima / suena, el lienzo es distinto del de reposo (anillo y giro de la tarjeta).
    await expect
      .poll(async () => Buffer.compare(before, await page.screenshot({ clip })), { timeout: 8000 })
      .not.toBe(0);
    await waitSources(page, 1);
    expect((await readSpy(page)).sources[0]?.duration).toBeGreaterThan(5);
  });

  test('teclado: cada animal es un botón alcanzable y Enter reproduce su sonido', async ({
    page,
  }) => {
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    const lion = page.getByRole('button', { name: 'Escuchar León' });
    await lion.focus();
    await expect(lion).toBeFocused();
    await page.keyboard.press('Enter');
    await waitSources(page, 1);
    expect(matchesFixture((await readSpy(page)).sources[0]!, fixtureFor('an_lion_onoma'))).toBe(
      true,
    );
  });

  test('es la única instancia de Phaser y se libera al salir', async ({ page }) => {
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    expect(await page.locator('canvas').count()).toBe(1);
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect.poll(() => page.locator('canvas').count()).toBe(0);
  });

  test('se adapta al girar el dispositivo: sigue habiendo 15 tarjetas dentro del área', async ({
    page,
  }) => {
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    const vp = page.viewportSize()!;
    await page.setViewportSize({ width: vp.height, height: vp.width });
    await expect(page.getByTestId('stage-root')).toHaveAttribute(
      'data-orientation',
      vp.height > vp.width ? 'landscape' : 'portrait',
    );
    await expect.poll(async () => (await targetIds(page)).length).toBe(15);
    const rect = await activity(page).boundingBox();
    for (const t of await page.locator('[data-target]').all()) {
      const b = await t.boundingBox();
      expect(b!.x).toBeGreaterThanOrEqual(rect!.x - 1);
      expect(b!.x + b!.width).toBeLessThanOrEqual(rect!.x + rect!.width + 1);
      expect(b!.y + b!.height).toBeLessThanOrEqual(rect!.y + rect!.height + 1);
    }
  });
});

/** Entra por la navegación real (con gesto) para que el audio esté desbloqueado al empezar. */
async function startGuess(page: Page) {
  await open(page, '/worlds/animals');
  await page.getByRole('link', { name: /Nivel 2: Adivina/ }).click();
  await waitScene(page, SCENES.guess);
  await expect(activity(page)).toHaveAttribute('data-question', '1');
}

const ANIMAL_NAMES = [
  'Perro',
  'Gato',
  'Vaca',
  'Pato',
  'Oveja',
  'Cerdo',
  'Caballo',
  'Gallo',
  'Burro',
  'Rana',
  'León',
  'Gallina',
  'Lobo',
  'Abeja',
  'Pollito',
];

test.describe('AnimalsGuessScene', () => {
  test('3 opciones sin nombre, botón de repetir y la pista es SOLO la onomatopeya del objetivo', async ({
    page,
  }) => {
    await startGuess(page);
    await waitSources(page, 0);
    const options = await optionIds(page);
    expect(options).toHaveLength(3);
    expect(new Set(options).size).toBe(3);
    await expect(page.getByRole('button', { name: /^Opción \d de 3$/ })).toHaveCount(3);
    await expect(page.getByRole('button', { name: 'Escuchar de nuevo el sonido' })).toBeVisible();

    // Nombre y onomatopeya escrita: no aparecen en el DOM de la actividad.
    const text = await activity(page).innerText();
    const labels = (
      await page
        .locator('[data-target]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))
    ).join(' ');
    for (const name of ANIMAL_NAMES) {
      expect(text).not.toContain(name);
      expect(labels).not.toContain(name);
    }
    expect(text + labels).not.toMatch(/guau|miau|muu|quac|beee|oink|bzz|roar|pío/i);

    await expect.poll(async () => (await playedKeys(page)).length).toBe(1);
    const keys = await playedKeys(page);
    expect(keys[0]).toMatch(/^an_[a-z]+_onoma$/);
    expect(options).toContain(await currentPromptId(page));
    const log = await readSpy(page);
    expect(log.oscillators).toBe(0);
    expect(log.speech).toBe(0);
  });

  test('permite repetir el audio sin límite: siempre el mismo sonido', async ({ page }) => {
    await startGuess(page);
    await waitSources(page, 1);
    const first = await currentPromptId(page);
    for (let i = 0; i < 3; i++) {
      await page.waitForTimeout(1800); // deja terminar la pista anterior
      await tap(page, 'repeat');
      await waitSources(page, i + 2);
    }
    const keys = await playedKeys(page);
    expect(keys).toHaveLength(4);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toBe(`an_${first}_onoma`);
  });

  test('un fallo no castiga ni avanza: la pista se repite y se puede acertar', async ({ page }) => {
    await startGuess(page);
    await waitSources(page, 1);
    const target = (await currentPromptId(page))!;
    const wrong = (await optionIds(page)).find((o) => o !== target)!;

    await tap(page, wrong);
    await expect(activity(page)).toHaveAttribute('data-wrong', '1');
    await expect(activity(page)).toHaveAttribute('data-question', '1'); // no avanza
    await waitSources(page, 2); // ayuda: se repite la pista
    expect(await currentPromptId(page)).toBe(target);

    // La misma opción incorrecta ya está atenuada: no cuenta dos veces.
    await page.waitForTimeout(450);
    await tap(page, wrong);
    await page.waitForTimeout(300);
    await expect(activity(page)).toHaveAttribute('data-wrong', '1');

    await tap(page, target);
    await expect(activity(page)).toHaveAttribute('data-solved', '1');
    await expect(activity(page)).toHaveAttribute('data-question', '2', { timeout: 15_000 });
  });

  test('sin temporizadores: esperar no avanza ni termina la partida', async ({ page }) => {
    await startGuess(page);
    await waitSources(page, 1);
    await page.waitForTimeout(4000);
    await expect(activity(page)).toHaveAttribute('data-question', '1');
    await expect(activity(page)).toHaveAttribute('data-answers', '0');
    await expect(page.getByTestId('guess-complete')).toHaveCount(0);
  });

  test('partida completa de 5 preguntas: aciertos con feedback sonoro (onomatopeya + nombre) y pantalla final', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await startGuess(page);
    const targets: string[] = [];
    for (let q = 1; q <= 5; q++) {
      await expect(activity(page)).toHaveAttribute('data-question', String(q), {
        timeout: 15_000,
      });
      await expect.poll(async () => (await playedKeys(page)).some(Boolean)).toBe(true);
      await expect.poll(() => currentPromptId(page)).toBeDefined();
      const prompt = (await currentPromptId(page))!;
      // La pista de ESTA pregunta es la última onomatopeya: espera a que aparezca la nueva.
      if (q > 1) expect(targets).not.toContain(prompt);
      targets.push(prompt);
      expect(await optionIds(page)).toContain(prompt);
      await page.waitForTimeout(450);
      await tap(page, prompt);
      await expect(activity(page)).toHaveAttribute('data-solved', String(q));
      // Feedback: tras la onomatopeya suena el nombre grabado del animal.
      await expect
        .poll(async () => (await playedKeys(page)).includes(`an_${prompt}_name`), {
          timeout: 10_000,
        })
        .toBe(true);
    }
    await expect(page.getByTestId('guess-complete')).toBeVisible({ timeout: 15_000 });
    await expect(activity(page)).toHaveAttribute('data-wrong', '0');
    expect(new Set(targets).size).toBe(5);

    // «Jugar otra vez» empieza una partida nueva.
    await page.getByRole('button', { name: 'Jugar otra vez' }).click();
    await expect(page.getByTestId('guess-complete')).toHaveCount(0);
    await expect(activity(page)).toHaveAttribute('data-question', '1');
    await expect(activity(page)).toHaveAttribute('data-solved', '0');
  });

  test('aleatoriza: en varias cargas cambian la primera pista y la posición de la correcta', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const firsts = new Set<string>();
    const positions = new Set<number>();
    for (let i = 0; i < 6; i++) {
      await startGuess(page);
      await waitSources(page, 1);
      const target = (await currentPromptId(page))!;
      firsts.add(target);
      positions.add((await optionIds(page)).indexOf(target));
      await page.getByRole('link', { name: 'Volver' }).click();
      await expect(page.getByRole('heading', { name: 'El mundo de los animales' })).toBeVisible();
    }
    expect(firsts.size).toBeGreaterThan(1);
    expect(positions.size).toBeGreaterThan(1);
  });

  test('teclado: las opciones y el botón de repetir se alcanzan con Tab y se activan con Enter', async ({
    page,
  }) => {
    await startGuess(page);
    await waitSources(page, 1);
    const repeat = page.getByRole('button', { name: 'Escuchar de nuevo el sonido' });
    await repeat.focus();
    await page.waitForTimeout(1800);
    await page.keyboard.press('Enter');
    await waitSources(page, 2);

    const target = (await currentPromptId(page))!;
    await page.locator(`[data-target="${target}"]`).focus();
    await page.waitForTimeout(450);
    await page.keyboard.press('Enter');
    await expect(activity(page)).toHaveAttribute('data-solved', '1');
  });

  test('sin las grabaciones, el juego sigue siendo jugable y no inventa sonidos', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await installAudioSpy(page);
    await serveNoAudio(page); // las grabaciones reales existen: se fuerza su ausencia
    await startGuess(page);
    const options = await optionIds(page);
    expect(options).toHaveLength(3);
    // Sin audio la pista no existe, pero el niño puede igualmente intentar y avanzar.
    await tap(page, options[0]!);
    await expect(activity(page)).toHaveAttribute('data-answers', '1');
    const log = await readSpy(page);
    expect(log.sources).toHaveLength(0);
    expect(log.oscillators).toBe(0);
    expect(log.speech).toBe(0);
    await context.close();
  });
});
