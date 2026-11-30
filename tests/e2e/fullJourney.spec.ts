import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { installAudioSpy, readSpy } from './audioSpy';
import { open, optionIds, SCENES, tap, waitScene } from './activity';
import { heard, identify, loadRefs, type Refs } from './realFingerprint';

/**
 * RECORRIDO COMPLETO con las grabaciones REALES (sin fixtures): bienvenida → mundo → los tres
 * niveles (explora, adivina, memoria) → resultados → siguiente nivel, en animales y en frutas.
 * Cada sonido se identifica comparando su envolvente con la del MP3 real que debería sonar, así
 * que se comprueba QUÉ archivo suena y en qué orden (instrucción, pista, feedback…).
 */
const ids = (file: string) =>
  (JSON.parse(readFileSync(file, 'utf8')) as { items: { id: string }[] }).items.map((i) => i.id);

const ANIMALS = ids('content/es/animals.json');
const FRUITS = ids('content/es/fruits.json');

const URLS: Record<string, string> = {};
for (const a of ANIMALS) URLS[`an_${a}_onoma`] = `/assets/audio/animals/onomatopoeia/${a}.mp3`;
for (const f of FRUITS) {
  URLS[`fr_${f}_name`] = `/assets/audio/fruits/${f}-name.mp3`;
  URLS[`fr_${f}_nA`] = `/assets/audio/fruits/find-${f}.mp3`;
}
for (const n of [
  'amazing',
  'completed',
  'congratulations',
  'correct',
  'excellent',
  'great-job',
  'retry',
])
  URLS[`fb_${n}`] = `/assets/audio/feedback/${n}.mp3`;
for (const n of [
  'animals-explore',
  'animals-guess',
  'fruits-explore',
  'fruits-guess',
  'goodbye',
  'listen-again',
  'memory',
  'next-level',
  'select-world',
  'welcome',
])
  URLS[`in_${n}`] = `/assets/audio/instructions/${n}.mp3`;

const activity = (page: Page) => page.getByTestId('activity');

/** Espera a que, en el orden dado, hayan sonado estas claves (otras pueden intercalarse). */
async function expectHeardInOrder(page: Page, refs: Refs, keys: string[]) {
  await expect
    .poll(
      async () => {
        const got = await heard(page, refs);
        let from = 0;
        for (const k of keys) {
          const at = got.indexOf(k, from);
          if (at < 0) return `falta ${k} (oído: ${got.join(', ')})`;
          from = at + 1;
        }
        return 'ok';
      },
      { timeout: 40_000, intervals: [300, 500, 1000] },
    )
    .toBe('ok');
}

/** Todo sonido reproducido se parece mucho a UN archivo real (nada inventado ni mezclado). */
async function expectAllReal(page: Page, refs: Refs) {
  const log = await readSpy(page);
  for (const s of log.sources) {
    const hit = identify(s.env, refs);
    expect(hit.d, `${hit.key} (d=${hit.d.toFixed(2)})`).toBeLessThan(0.12);
    expect(s.peak).toBeGreaterThan(0.02);
  }
  expect(log.oscillators).toBe(0);
  expect(log.speech).toBe(0);
}

/** Último elemento cuya pista (clave con el prefijo/sufijo dado) ha sonado. */
async function lastPrompt(page: Page, refs: Refs, re: RegExp): Promise<string | undefined> {
  const keys = (await heard(page, refs)).filter((k) => re.test(k));
  return keys.at(-1)?.replace(re, '$1');
}

async function playGuess(page: Page, refs: Refs, world: 'animals' | 'fruits') {
  const promptRe = world === 'animals' ? /^an_(.+)_onoma$/ : /^fr_(.+)_nA$/;
  const reward = (id: string) => (world === 'animals' ? `an_${id}_onoma` : `fr_${id}_name`);

  for (let q = 1; q <= 5; q++) {
    await expect(activity(page)).toHaveAttribute('data-question', String(q), { timeout: 40_000 });
    if (q === 1) await expectHeardInOrder(page, refs, [`in_${world}-guess`]);
    // La pista de ESTA pregunta: la última que suena y está entre las opciones.
    let target: string | undefined;
    await expect
      .poll(
        async () => {
          const options = await optionIds(page);
          const candidate = await lastPrompt(page, refs, promptRe);
          target = candidate && options.includes(candidate) ? candidate : undefined;
          return target ?? null;
        },
        { timeout: 40_000, intervals: [300, 500, 1000] },
      )
      .not.toBeNull();
    const correct = target!;
    await page.waitForTimeout(500);

    if (q === 1) {
      // Un fallo a propósito: «escucha otra vez» y la pista de nuevo, sin castigo.
      const wrong = (await optionIds(page)).find((o) => o !== correct)!;
      await tap(page, wrong);
      await expect(activity(page)).toHaveAttribute('data-wrong', '1');
      await expectHeardInOrder(page, refs, ['in_listen-again']);
      await page.waitForTimeout(500);
    }
    // Esperar a que acabe lo que suena antes de acertar (el audio es monofónico).
    await page.waitForTimeout(q === 1 ? 4500 : 2500);
    await tap(page, correct);
    await expect(activity(page)).toHaveAttribute('data-solved', String(q));
    await expectHeardInOrder(page, refs, ['fb_correct', reward(correct)]);
  }
  await expect(page.getByTestId('guess-complete')).toBeVisible({ timeout: 40_000 });
}

async function playMemory(page: Page, refs: Refs, world: 'animals' | 'fruits') {
  const keyRe = world === 'animals' ? /^an_(.+)_onoma$/ : /^fr_(.+)_name$/;
  const items = new Map<number, string>();
  const matched = new Set<number>();
  const compared = async () =>
    Number((await activity(page).getAttribute('data-matched')) ?? 0) +
    Number((await activity(page).getAttribute('data-failed')) ?? 0);

  const reveal = async (index: number) => {
    const before = (await readSpy(page)).sources.length;
    await tap(page, `card-${index}`);
    await expect
      .poll(async () => (await readSpy(page)).sources.length, { timeout: 30_000 })
      .toBeGreaterThan(before);
    const log = await readSpy(page);
    const hit = identify(log.sources.at(-1)!.env, refs);
    const m = keyRe.exec(hit.key);
    expect(m, `carta ${index} → ${hit.key}`).not.toBeNull();
    items.set(index, m![1]!);
  };

  let done = 0;
  for (const [a, b] of [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
  ] as const) {
    await reveal(a);
    await reveal(b);
    done += 1;
    await expect.poll(compared, { timeout: 20_000 }).toBe(done);
    if (items.get(a) === items.get(b)) {
      matched.add(a);
      matched.add(b);
    }
  }
  const byItem = new Map<string, number[]>();
  for (const [i, id] of items) byItem.set(id, [...(byItem.get(id) ?? []), i]);
  for (const [, [a, b]] of byItem) {
    if (a === undefined || b === undefined || matched.has(a)) continue;
    await reveal(a);
    await reveal(b);
    done += 1;
    await expect.poll(compared, { timeout: 20_000 }).toBe(done);
  }
  await expect(page.getByTestId('guess-complete')).toBeVisible({ timeout: 20_000 });
}

for (const world of ['animals', 'fruits'] as const) {
  test(`recorrido completo de ${world === 'animals' ? 'los animales' : 'las frutas'} con las grabaciones reales`, async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => {
      if (m.text().includes('GL Driver Message')) return;
      if (m.type() === 'error') problems.push(m.text());
    });
    const badAudio: string[] = [];
    page.on('response', (r) => {
      if (r.url().includes('/assets/audio/') && !r.ok()) badAudio.push(`${r.status()} ${r.url()}`);
    });
    await installAudioSpy(page);

    // 1 · Bienvenida: el botón de sonido dice la bienvenida real.
    await open(page, '/');
    const refs = await loadRefs(page, URLS);
    await page.getByRole('button', { name: 'Escuchar la bienvenida' }).click();
    await expectHeardInOrder(page, refs, ['in_welcome']);

    // 2 · Mundos: al entrar suena «¿qué quieres explorar?».
    await page.getByRole('link', { name: 'JUGAR' }).click();
    await expect(page.getByRole('heading', { name: '¿Qué quieres explorar?' })).toBeVisible();
    await expectHeardInOrder(page, refs, ['in_welcome', 'in_select-world']);
    await page
      .getByRole('link', { name: world === 'animals' ? 'Los animales' : 'Las frutas' })
      .click();

    // 3 · Niveles: los tres accesibles, sin estrellas todavía.
    for (const level of [/Nivel 1: Explora/, /Nivel 2: Adivina/, /Nivel 3: Memoria/])
      await expect(page.getByRole('link', { name: level })).toBeVisible();
    await expect(page.getByRole('link', { name: /Explora.*0 de 3 estrellas/ })).toBeVisible();

    // 4 · Explora: instrucción real y cada toque suena su archivo.
    await page.getByRole('link', { name: /Nivel 1: Explora/ }).click();
    await waitScene(page, world === 'animals' ? SCENES.explore : SCENES.fruitsExplore);
    await expectHeardInOrder(page, refs, [`in_${world}-explore`]);
    const tapIds = (world === 'animals' ? ANIMALS : FRUITS).slice(0, 3);
    for (const id of tapIds) {
      await page.waitForTimeout(450);
      await tap(page, id);
      await expectHeardInOrder(page, refs, [
        world === 'animals' ? `an_${id}_onoma` : `fr_${id}_name`,
      ]);
    }
    await page.getByRole('link', { name: 'Volver' }).click();

    // 5 · Adivina: instrucción → pista → fallo con ayuda → aciertos con feedback → 5 preguntas.
    await page.getByRole('link', { name: /Nivel 2: Adivina/ }).click();
    await waitScene(page, world === 'animals' ? SCENES.guess : SCENES.fruitsGuess);
    await playGuess(page, refs, world);

    // 6 · Resultados: felicitación grabada (con un fallo → 2 estrellas) e invitación al siguiente nivel.
    await page.getByRole('link', { name: 'Ver resultados' }).click();
    await expect(page.getByTestId('results')).toHaveAttribute('data-stars', '2');
    await expectHeardInOrder(page, refs, ['fb_great-job', 'in_next-level']);
    await expect(page.locator('[data-filled="true"][data-animated="true"]')).toHaveCount(2);

    // 7 · Siguiente nivel = Memoria: instrucción real y partida completa.
    await page.getByRole('link', { name: 'Siguiente nivel' }).click();
    await waitScene(page, world === 'animals' ? SCENES.animalsMemory : SCENES.fruitsMemory);
    await expectHeardInOrder(page, refs, ['in_memory']);
    await playMemory(page, refs, world);
    await page.getByRole('link', { name: 'Ver resultados' }).click();
    await expect(page.getByTestId('results')).toBeVisible();
    await expect(page.getByTestId('results')).toHaveAttribute('data-activity', `${world}-memory`);

    // 8 · Tras memoria, «siguiente nivel» vuelve al mapa; las estrellas quedaron guardadas.
    await page.getByRole('link', { name: 'Siguiente nivel' }).click();
    await expect(page.getByRole('heading', { name: '¿Qué quieres explorar?' })).toBeVisible();
    await page
      .getByRole('link', { name: world === 'animals' ? 'Los animales' : 'Las frutas' })
      .click();
    await expect(page.getByRole('link', { name: /Adivina.*2 de 3 estrellas/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Memoria.*[123] de 3 estrellas/ })).toBeVisible();

    // Todo lo que sonó es un archivo real; sin errores ni peticiones de audio fallidas.
    await expectAllReal(page, refs);
    expect(badAudio).toEqual([]);
    expect(problems).toEqual([]);
  });
}
