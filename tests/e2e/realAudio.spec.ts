import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { installAudioSpy, readSpy } from './audioSpy';
import { open, optionIds, SCENES, tap, waitScene, waitSources } from './activity';

/**
 * Validación con las GRABACIONES REALES (public/assets/audio/animals/onomatopoeia/<id>.mp3):
 * sin fixtures ni rutas interceptadas. Comprueba que la app web pide cada archivo, lo
 * decodifica y reproduce EL ARCHIVO de ese animal (misma duración que el MP3 decodificado por el
 * navegador), con sonido real (no silencio), y sin voz sintética ni osciladores.
 */
const animals = (
  JSON.parse(readFileSync(join(process.cwd(), 'content/es/animals.json'), 'utf8')) as {
    items: { id: string; name: string }[];
  }
).items;

const urlOf = (id: string) => `/assets/audio/animals/onomatopoeia/${id}.mp3`;

/** Duración (s) del MP3 real, decodificado por el propio navegador. */
const realDuration = (page: Page, id: string): Promise<number> =>
  page.evaluate(async (url) => {
    const res = await fetch(url);
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('audio'))
      throw new Error(`${url}: ${res.status} ${res.headers.get('content-type') ?? ''}`);
    const ctx = new OfflineAudioContext(1, 1, 44100);
    return (await ctx.decodeAudioData(await res.arrayBuffer())).duration;
  }, urlOf(id));

test.beforeEach(async ({ page }) => {
  await installAudioSpy(page);
});

test.describe('grabaciones reales de los animales', () => {
  test('los 15 archivos existen, son MP3 válidos y duran entre 0,3 y 10 s', async ({ page }) => {
    await open(page, '/');
    const report: string[] = [];
    for (const a of animals) {
      const d = await realDuration(page, a.id);
      report.push(`${a.id}=${d.toFixed(2)}s`);
      expect(d, a.id).toBeGreaterThan(0.3);
      expect(d, a.id).toBeLessThan(10);
    }
    test.info().annotations.push({ type: 'duraciones', description: report.join(' ') });
  });

  for (const a of animals) {
    test(`tocar ${a.name} reproduce su archivo real (${a.id}.mp3)`, async ({ page }) => {
      await open(page, '/play/animals-explore');
      await waitScene(page, SCENES.explore);
      const expected = await realDuration(page, a.id);

      await tap(page, a.id);
      await expect(page.getByTestId('activity')).toHaveAttribute('data-last-tap', a.id);
      await waitSources(page, 1);
      await expect(page.getByTestId('activity')).toHaveAttribute('data-last-audio', 'played');

      const log = await readSpy(page);
      expect(log.sources).toHaveLength(1);
      const played = log.sources[0]!;
      expect(played.duration).toBeCloseTo(expected, 1); // ±0,05 s: es ESE archivo
      expect(played.peak, 'no es silencio').toBeGreaterThan(0.02);
      expect(log.oscillators).toBe(0);
      expect(log.speech).toBe(0);
    });
  }

  test('«adivina»: la pista que suena es el archivo real de una de las tres opciones', async ({
    page,
  }) => {
    await open(page, '/worlds/animals');
    await page.getByRole('link', { name: /Nivel 2: Adivina/ }).click();
    await waitScene(page, SCENES.guess);
    const options = await optionIds(page);
    const durations = await Promise.all(options.map((id) => realDuration(page, id)));
    // Con el audio desbloqueado suena primero la instrucción real y después la pista.
    const isPrompt = (s: { duration: number }) =>
      durations.some((d) => Math.abs(d - s.duration) < 0.06);
    await expect.poll(async () => (await readSpy(page)).sources.some(isPrompt)).toBe(true);
    const played = (await readSpy(page)).sources.find(isPrompt)!;
    expect(played.peak).toBeGreaterThan(0.02);
    const before = (await readSpy(page)).sources.length;
    await tap(page, 'repeat'); // repetir sigue funcionando con el archivo real
    await waitSources(page, before + 1);
  });

  test('«memoria» de animales: al descubrir una carta suena un archivo real', async ({ page }) => {
    await open(page, '/play/animals-memory');
    await waitScene(page, SCENES.animalsMemory);
    await tap(page, 'card-0');
    await waitSources(page, 1);
    const played = (await readSpy(page)).sources[0]!;
    const all = await Promise.all(animals.map((a) => realDuration(page, a.id)));
    expect(all.some((d) => Math.abs(d - played.duration) < 0.06)).toBe(true);
    expect(played.peak).toBeGreaterThan(0.02);
  });

  test('sin errores de consola ni peticiones fallidas al reproducir los 15', async ({ page }) => {
    test.setTimeout(120_000);
    const problems: string[] = [];
    page.on('console', (m) => {
      if (m.text().includes('GL Driver Message')) return;
      if (m.type() === 'error') problems.push(m.text());
    });
    page.on('pageerror', (e) => problems.push(e.message));
    const bad: string[] = [];
    page.on('response', (r) => {
      if (r.url().includes('/onomatopoeia/') && !r.ok()) bad.push(`${r.status()} ${r.url()}`);
    });
    await open(page, '/play/animals-explore');
    await waitScene(page, SCENES.explore);
    for (const [i, a] of animals.entries()) {
      await tap(page, a.id);
      await waitSources(page, i + 1);
      await page.waitForTimeout(450);
    }
    expect(bad).toEqual([]);
    expect(problems).toEqual([]);
  });
});
