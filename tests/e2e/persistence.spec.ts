import { expect, test, type Page } from '@playwright/test';
import { serveAudioFixtures } from './audioFixtures';
import { installAudioSpy } from './audioSpy';
import { currentPromptId, open, optionIds, playedKeys, SCENES, tap, waitScene } from './activity';

const KEY = 'pequenos-exploradores:save';
const PREFIX = 'pequenos-exploradores:';

interface SavedSave {
  settings: { masterVolume: number; animalSounds: boolean; narration: boolean; music: boolean };
  progress: {
    discovered: { animals: string[]; fruits: string[] };
    levels: Record<
      string,
      { stars: number; bestScore: number; plays: number; completions: number }
    >;
  };
  stats: { roundsPlayed: number; exploreSessions: number };
  recentSessions: unknown[];
  medals: { id: string }[];
}

/** Lee el guardado tal como está en localStorage (o null). */
const readSave = (page: Page) =>
  page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as { v: number; savedAt: string; data: unknown }) : null;
  }, KEY) as Promise<{ v: number; savedAt: string; data: SavedSave } | null>;

const activity = (page: Page) => page.getByTestId('activity');

const openSettings = async (page: Page) => {
  await page.getByRole('button', { name: 'Configuración' }).click();
  return page.getByRole('dialog', { name: 'Configuración' });
};

test.beforeEach(async ({ page }) => {
  await installAudioSpy(page);
  await serveAudioFixtures(page);
});

test.describe('persistencia en localStorage', () => {
  test('la configuración se guarda y sigue ahí tras recargar', async ({ page }) => {
    await open(page, '/');
    const dialog = await openSettings(page);
    await dialog.getByRole('switch', { name: 'Música ambiental' }).click();
    await dialog.getByRole('switch', { name: 'Narraciones' }).click();
    await expect.poll(async () => (await readSave(page))?.data.settings.music).toBe(true); // debounce 500 ms

    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    const again = await openSettings(page);
    await expect(again.getByRole('switch', { name: 'Música ambiental' })).toBeChecked();
    await expect(again.getByRole('switch', { name: 'Narraciones' })).not.toBeChecked();
    await expect(again.getByRole('switch', { name: 'Sonidos de animales' })).toBeChecked();
  });

  test('el guardado usa la clave pequenos-exploradores:save, un sobre versionado y solo días', async ({
    page,
  }) => {
    await open(page, '/');
    const dialog = await openSettings(page);
    await dialog.getByRole('switch', { name: 'Música ambiental' }).click();
    await expect.poll(() => readSave(page)).not.toBeNull();
    const save = (await readSave(page))!;
    expect(save.v).toBe(2);
    expect(save.savedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const raw = await page.evaluate((k) => localStorage.getItem(k) ?? '', KEY);
    expect(raw).not.toMatch(/T\d{2}:\d{2}/); // sin horas
    expect(raw.length).toBeLessThan(20_000);
  });

  test('explorar descubre elementos, guarda al salir y las estrellas se ven tras recargar', async ({
    page,
  }) => {
    await open(page, '/play/fruits-explore');
    await waitScene(page, SCENES.fruitsExplore);
    for (const id of ['apple', 'banana', 'orange', 'strawberry']) {
      await tap(page, id);
      await page.waitForTimeout(450);
    }
    await expect(activity(page)).toHaveAttribute('data-last-tap', 'strawberry');
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect(page.getByRole('heading', { name: 'El mundo de las frutas' })).toBeVisible();

    await expect
      .poll(async () => (await readSave(page))?.data.progress.discovered.fruits)
      .toEqual(['apple', 'banana', 'orange', 'strawberry']);
    const saved = (await readSave(page))!.data;
    expect(saved.progress.levels['fruits-explore']).toMatchObject({
      stars: 1,
      bestScore: 4,
      plays: 1,
    });
    expect(saved.stats.exploreSessions).toBe(1);
    await expect(page.getByRole('link', { name: /Explora.*1 de 3 estrellas/ })).toBeVisible();

    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole('link', { name: /Explora.*1 de 3 estrellas/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Adivina.*0 de 3 estrellas/ })).toBeVisible();
  });

  test('terminar una partida de adivina guarda estrellas, mejor resultado, logro y sesión, y persiste tras recargar', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await open(page, '/worlds/animals');
    await page.getByRole('link', { name: /Nivel 2: Adivina/ }).click();
    await waitScene(page, SCENES.guess);
    for (let q = 1; q <= 5; q++) {
      await expect(activity(page)).toHaveAttribute('data-question', String(q), { timeout: 15_000 });
      await expect.poll(() => currentPromptId(page)).toBeDefined();
      const prompt = (await currentPromptId(page))!;
      expect(await optionIds(page)).toContain(prompt);
      await page.waitForTimeout(450);
      await tap(page, prompt);
      await expect(activity(page)).toHaveAttribute('data-solved', String(q));
      await expect
        .poll(async () => (await playedKeys(page)).includes(`an_${prompt}_name`), {
          timeout: 10_000,
        })
        .toBe(true);
    }
    await expect(page.getByTestId('guess-complete')).toBeVisible({ timeout: 15_000 });

    // Se guarda al finalizar, sin esperar a nada más.
    const saved = (await readSave(page))!.data;
    expect(saved.stats.roundsPlayed).toBe(1);
    expect(saved.progress.levels['animals-guess']).toMatchObject({
      stars: 3,
      bestScore: 5,
      completions: 1,
    });
    expect(saved.medals.map((a) => a.id)).toContain('sharp-ears');
    expect(saved.recentSessions).toHaveLength(1);
    expect(saved.progress.discovered.animals).toEqual([]); // adivina no descubre: solo explora

    // Resultados reales: 3 estrellas, total acumulado y la medalla nueva.
    await page.getByRole('link', { name: 'Ver resultados' }).click();
    await expect(page.getByTestId('results')).toHaveAttribute('data-stars', '3');
    await expect(page.getByTestId('results')).toHaveAttribute('data-total-stars', '3');
    await expect(page.getByLabel('Medalla nueva: Oído de oro')).toBeVisible();

    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await page.goto('/#/worlds/animals');
    await expect(page.getByRole('link', { name: /Adivina.*3 de 3 estrellas/ })).toBeVisible();
  });

  test('reinicio: pide confirmación, «Cancelar» conserva y «Sí, borrar» limpia el progreso y conserva la configuración', async ({
    page,
  }) => {
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    for (const id of ['dog', 'cat', 'cow', 'duck', 'sheep']) {
      await tap(page, id);
      await page.waitForTimeout(450);
    }
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect
      .poll(async () => (await readSave(page))?.data.progress.discovered.animals.length)
      .toBe(5);

    await page.goto('/#/');
    const dialog = await openSettings(page);
    await dialog.getByRole('switch', { name: 'Música ambiental' }).click();
    await dialog.getByRole('button', { name: 'Reiniciar progreso' }).click();
    const confirm = page.getByRole('dialog', { name: '¿Borrar todo el progreso?' });
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    expect((await readSave(page))!.data.progress.discovered.animals).toHaveLength(5);

    await page
      .getByRole('dialog', { name: 'Configuración' })
      .getByRole('button', { name: 'Reiniciar progreso' })
      .click();
    await page.getByRole('button', { name: 'Sí, borrar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const after = (await readSave(page))!.data;
    expect(after.progress.discovered.animals).toEqual([]);
    expect(after.stats.exploreSessions).toBe(0);
    expect(after.recentSessions).toEqual([]);
    expect(after.medals).toEqual([]);
    expect(after.settings.music).toBe(true);
    // Sin copias que resuciten el progreso.
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([KEY]);

    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await page.goto('/#/worlds/animals');
    await expect(page.getByRole('link', { name: /Explora.*0 de 3 estrellas/ })).toBeVisible();
  });

  test('solo se escriben claves con el prefijo de la app; sin cookies ni sessionStorage', async ({
    page,
    context,
  }) => {
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await tap(page, 'cow');
    await page.waitForTimeout(450);
    await tap(page, 'dog');
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect.poll(() => readSave(page)).not.toBeNull();

    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.every((k) => k.startsWith(PREFIX))).toBe(true);
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
    const all = await page.evaluate(() => Object.values(localStorage).join('\n'));
    expect(all).not.toMatch(/mp3|blob:|data:|base64|tween|angle/i);
  });
});

test.describe('recuperación de errores de almacenamiento', () => {
  test('JSON corrupto: la app arranca, se juega y se avisa a los adultos', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, '/');
    await page.evaluate((k) => {
      localStorage.setItem(k, '{"v":1,"data":{ truncado');
    }, KEY);
    await page.reload();
    await page.evaluate(() => document.fonts.ready);

    const dialog = await openSettings(page);
    await expect(dialog.getByTestId('storage-notice')).toContainText('de cero');
    expect(
      await page.evaluate(() => localStorage.getItem('pequenos-exploradores:save:corrupt')),
    ).toBe('{"v":1,"data":{ truncado');
    await dialog.getByRole('button', { name: 'Cerrar' }).click();

    // Se puede jugar y se vuelve a guardar bien.
    await page.goto('/#/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await tap(page, 'cow');
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect
      .poll(async () => (await readSave(page))?.data.progress.discovered.animals)
      .toEqual(['cow']);
    expect(errors).toEqual([]);
  });

  test('un guardado válido dañado después se recupera de la copia de seguridad', async ({
    page,
  }) => {
    await open(page, '/');
    const dialog = await openSettings(page);
    await dialog.getByRole('switch', { name: 'Música ambiental' }).click();
    await expect.poll(async () => (await readSave(page))?.data.settings.music).toBe(true);
    await dialog.getByRole('switch', { name: 'Narraciones' }).click(); // 2.º guardado → el 1.º pasa a backup
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('pequenos-exploradores:save:backup')))
      .not.toBeNull();

    await page.evaluate((k) => {
      localStorage.setItem(k, 'basura');
    }, KEY);
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    const again = await openSettings(page);
    await expect(again.getByTestId('storage-notice')).toContainText('copia de seguridad');
    await expect(again.getByRole('switch', { name: 'Música ambiental' })).toBeChecked();
  });

  test('versión futura: se puede jugar pero NO se sobrescribe el guardado', async ({ page }) => {
    const future = JSON.stringify({
      v: 9,
      savedAt: '2030-01-01',
      hash: 'x',
      data: { de: 'la v9' },
    });
    await open(page, '/');
    await page.evaluate(
      ([k, v]) => {
        localStorage.setItem(k!, v!);
      },
      [KEY, future],
    );
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    const dialog = await openSettings(page);
    await expect(dialog.getByTestId('storage-notice')).toContainText('versión más nueva');
    await dialog.getByRole('switch', { name: 'Música ambiental' }).click();
    await page.waitForTimeout(900);
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBe(future);
  });

  test('localStorage lleno (QuotaExceededError): el juego sigue y avisa, sin excepciones', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('cuota', 'QuotaExceededError');
      };
    });
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    await tap(page, 'cow');
    await page.waitForTimeout(450);
    await tap(page, 'dog');
    await page.getByRole('link', { name: 'Volver' }).click();
    await expect(page.getByRole('heading', { name: 'El mundo de los animales' })).toBeVisible();
    // El progreso vive en memoria durante la sesión.
    await expect(page.getByRole('link', { name: /Explora.*0 de 3 estrellas/ })).toBeVisible();

    await page.goto('/#/');
    const dialog = await openSettings(page);
    await expect(dialog.getByTestId('storage-notice')).toContainText('No se puede guardar');
    expect(errors).toEqual([]);
  });

  test('localStorage inaccesible (SecurityError): modo memoria sin romper la app', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('denegado', 'SecurityError');
        },
      });
    });
    await open(page, '/');
    const dialog = await openSettings(page);
    await expect(dialog.getByTestId('storage-notice')).toContainText('No se puede guardar');
    await dialog.getByRole('switch', { name: 'Música ambiental' }).click();
    await expect(dialog.getByRole('switch', { name: 'Música ambiental' })).toBeChecked();
    expect(errors).toEqual([]);
  });
});
