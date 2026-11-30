import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalog, FEEDBACK, INSTRUCTION } from '@content/index';
import {
  instructionKeyForActivity,
  nextActivityPath,
  praiseKeyForStars,
  resultAudioKeys,
} from '@content/rewards';
import { createRng } from '@domain/index';
import { createEventBus } from '@game/EventBus';
import { animalItems, fruitItems } from '@game/activities/content';
import { ExploreController } from '@game/activities/ExploreController';
import { GuessController, type GuessCues } from '@game/activities/GuessController';
import { MemoryController } from '@game/activities/MemoryController';
import { createAudioHarness } from '../helpers/audioHarness';

const CUES: GuessCues = {
  intro: 'in_fruits-guess',
  correct: FEEDBACK.correct,
  listenAgain: INSTRUCTION.listenAgain,
  retry: FEEDBACK.retry,
};
const flush = async (n = 80) => {
  for (let i = 0; i < n; i++) await Promise.resolve();
};
const noopView = {
  deal: () => undefined,
  reveal: () => undefined,
  hide: () => undefined,
  match: () => undefined,
  showComplete: () => undefined,
};

describe('textos de la voz: selección de grabaciones', () => {
  it('estrellas → frase: 1 completado, 2 buen trabajo, 3 excelente; 0 → ninguna', () => {
    expect(praiseKeyForStars(1)).toBe('fb_completed');
    expect(praiseKeyForStars(2)).toBe('fb_great-job');
    expect(praiseKeyForStars(3)).toBe('fb_excellent');
    expect(praiseKeyForStars(0)).toBeUndefined();
    expect(praiseKeyForStars(4)).toBeUndefined();
  });

  it('la instrucción de cada actividad es su archivo (memoria compartida por los dos mundos)', () => {
    expect(instructionKeyForActivity('animals-explore')).toBe('in_animals-explore');
    expect(instructionKeyForActivity('fruits-guess')).toBe('in_fruits-guess');
    expect(instructionKeyForActivity('animals-memory')).toBe('in_memory');
    expect(instructionKeyForActivity('fruits-memory')).toBe('in_memory');
  });

  it('secuencia de resultados: estrellas, «increíble» solo si mejora, «felicidades» con medalla, siguiente nivel', () => {
    const base = { stars: 2, newBest: false, previousBestStars: 0, medals: [] as string[] };
    expect(resultAudioKeys(base)).toEqual(['fb_great-job', 'in_next-level']);
    expect(resultAudioKeys({ ...base, newBest: true, previousBestStars: 0 })).toEqual([
      'fb_great-job',
      'in_next-level',
    ]); // primera vez: no es un «récord»
    expect(resultAudioKeys({ ...base, newBest: true, previousBestStars: 1 })).toEqual([
      'fb_great-job',
      'fb_amazing',
      'in_next-level',
    ]);
    expect(resultAudioKeys({ ...base, stars: 3, medals: ['sharp-ears'] })).toEqual([
      'fb_excellent',
      'fb_congratulations',
      'in_next-level',
    ]);
  });

  it('siguiente nivel: explora → adivina → memoria → mapa, en el mismo mundo', () => {
    expect(nextActivityPath('animals-explore')).toBe('/play/animals-guess');
    expect(nextActivityPath('fruits-guess')).toBe('/play/fruits-memory');
    expect(nextActivityPath('animals-memory')).toBe('/worlds');
  });

  it('todas las claves usadas existen en el catálogo declarado', () => {
    const declared = new Set([
      ...catalog.feedback.map((f) => f.key),
      ...catalog.instructions.map((f) => f.key),
    ]);
    for (const k of [...Object.values(FEEDBACK), ...Object.values(INSTRUCTION)])
      expect(declared.has(k), k).toBe(true);
    for (const a of ['animals', 'fruits'])
      for (const l of ['explore', 'guess'])
        expect(declared.has(instructionKeyForActivity(`${a}-${l}`)), `${a}-${l}`).toBe(true);
  });
});

describe('Explore / Memory: instrucción al entrar', () => {
  it('suena solo con el audio desbloqueado y un toque posterior la interrumpe', async () => {
    const h = createAudioHarness(['in_animals-explore', 'an_cow_onoma']);
    const items = animalItems(catalog);
    const mk = () =>
      new ExploreController({
        items,
        audio: h.audio,
        bus: createEventBus(),
        introKey: 'in_animals-explore',
        view: {
          bounce: () => undefined,
          setPlaying: () => undefined,
          markMissing: () => undefined,
        },
      });
    mk().start();
    await flush();
    expect(h.backend.started).toHaveLength(0); // sin gesto: no se fuerza el AudioContext
    expect(h.backend.unlockCalls).toBe(0);

    await h.audio.unlock();
    const c = mk();
    c.start();
    await flush();
    expect(h.backend.labelOf(0)).toBe('in_animals-explore');
    await c.tap('cow');
    await flush();
    expect(h.backend.started[0]?.stopped).toBe(true);
    expect(h.backend.labelOf(1)).toBe('an_cow_onoma');
  });

  it('memoria: la instrucción suena al empezar y la primera carta la interrumpe', async () => {
    const h = createAudioHarness(['in_memory', ...fruitItems(catalog).map((i) => i.exploreKey)]);
    await h.audio.unlock();
    const c = new MemoryController({
      items: fruitItems(catalog),
      audio: h.audio,
      bus: createEventBus(),
      rng: createRng(1),
      introKey: 'in_memory',
      view: noopView,
    });
    c.start();
    await flush();
    expect(h.backend.labelOf(0)).toBe('in_memory');
    c.select(0);
    await flush();
    expect(h.backend.started[0]?.stopped).toBe(true);
    expect(h.backend.labelOf(1)).toMatch(/^fr_[a-z]+_name$/);
  });
});

describe('Guess: voces de acompañamiento', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const setup = async (unlocked = true) => {
    const items = fruitItems(catalog);
    const keys = [
      ...items.flatMap((i) => [i.exploreKey, i.promptKey]),
      ...Object.values(CUES).filter((k): k is string => Boolean(k)),
    ];
    const h = createAudioHarness(keys);
    if (unlocked) await h.audio.unlock();
    let t = 0;
    const calls: string[] = [];
    const options: { ids: readonly string[] } = { ids: [] };
    const c = new GuessController({
      items,
      audio: h.audio,
      bus: createEventBus(),
      rng: createRng(4),
      now: () => (t += 1000),
      settleMs: 0,
      cues: CUES,
      view: {
        showQuestion: (q) => {
          options.ids = q.optionIds;
          calls.push('q');
        },
        wobble: () => undefined,
        dim: () => undefined,
        glow: (id) => calls.push(`glow:${id}`),
        celebrate: () => undefined,
        setPromptPlaying: () => undefined,
        showComplete: () => undefined,
      },
    });
    const endAll = async () => {
      for (let i = 0; i < 20; i++) {
        await flush();
        for (const v of h.backend.started) v.end();
        await vi.advanceTimersByTimeAsync(5);
      }
    };
    return { ...h, c, options, endAll };
  };
  const labels = (h: Awaited<ReturnType<typeof setup>>) =>
    h.backend.started.map((_, i) => h.backend.labelOf(i) ?? '');

  it('al empezar: primero la instrucción y DESPUÉS la pista', async () => {
    const t = await setup();
    t.c.start();
    await flush();
    expect(labels(t)).toEqual(['in_fruits-guess']);
    await t.endAll();
    expect(labels(t)[1]).toMatch(/^fr_[a-z]+_nA$/);
  });

  it('si el niño pide la pista durante la instrucción, no se repite después', async () => {
    const t = await setup();
    t.c.start();
    await flush();
    await t.c.repeat(); // interrumpe la instrucción con la pista
    await t.endAll();
    expect(labels(t).filter((l) => l.endsWith('_nA'))).toHaveLength(1);
  });

  it('sin gesto previo no suena la instrucción (pero la partida funciona)', async () => {
    const t = await setup(false);
    t.c.start();
    await flush();
    expect(labels(t)).not.toContain('in_fruits-guess');
    expect(t.options.ids).toHaveLength(3);
  });

  it('1.er fallo: «escucha otra vez» y la pista; 2.º fallo: «inténtalo de nuevo», la pista y la correcta brilla', async () => {
    const t = await setup();
    t.c.start();
    await t.endAll();
    const target = labels(t)
      .find((l) => l.endsWith('_nA'))!
      .replace(/^fr_|_nA$/g, '');
    const before = t.backend.started.length;
    const wrongs = t.options.ids.filter((o) => o !== target);

    await t.c.select(wrongs[0]!);
    await t.endAll();
    expect(labels(t).slice(before, before + 2)).toEqual(['in_listen-again', `fr_${target}_nA`]);

    const mid = t.backend.started.length;
    await t.c.select(wrongs[1]!);
    await t.endAll();
    expect(labels(t).slice(mid, mid + 2)).toEqual(['fb_retry', `fr_${target}_nA`]);
  });

  it('acierto: «¡Correcto!» antes del refuerzo del elemento', async () => {
    const t = await setup();
    t.c.start();
    await t.endAll();
    const target = labels(t)
      .find((l) => l.endsWith('_nA'))!
      .replace(/^fr_|_nA$/g, '');
    const before = t.backend.started.length;
    await t.c.select(target);
    await t.endAll();
    expect(labels(t).slice(before, before + 2)).toEqual(['fb_correct', `fr_${target}_name`]);
  });

  it('sin cues se comporta como antes (la pista suena sola)', async () => {
    const h = createAudioHarness(fruitItems(catalog).map((i) => i.promptKey));
    const c = new GuessController({
      items: fruitItems(catalog),
      audio: h.audio,
      bus: createEventBus(),
      rng: createRng(4),
      view: {
        showQuestion: () => undefined,
        wobble: () => undefined,
        dim: () => undefined,
        glow: () => undefined,
        celebrate: () => undefined,
        setPromptPlaying: () => undefined,
        showComplete: () => undefined,
      },
    });
    c.start();
    await flush();
    expect(h.backend.labelOf(0)).toMatch(/_nA$/);
  });
});

describe('salir de la pantalla mientras una voz se carga: no queda sonando', () => {
  it('Guess: una voz que arranca tras dispose se corta (no bloquea a la pantalla siguiente)', async () => {
    const items = fruitItems(catalog);
    const h = createAudioHarness([
      ...items.flatMap((i) => [i.promptKey, i.exploreKey]),
      'in_fruits-guess',
    ]);
    await h.audio.unlock();
    const c = new GuessController({
      items,
      audio: h.audio,
      bus: createEventBus(),
      rng: createRng(2),
      cues: { intro: 'in_fruits-guess' },
      view: {
        showQuestion: () => undefined,
        wobble: () => undefined,
        dim: () => undefined,
        glow: () => undefined,
        celebrate: () => undefined,
        setPromptPlaying: () => undefined,
        showComplete: () => undefined,
      },
    });
    c.start(); // la instrucción empieza a cargarse…
    c.dispose(); // …y se sale de la pantalla antes de que arranque
    await flush();
    expect(h.backend.live).toHaveLength(0);
    // La pantalla siguiente (prioridad normal) puede sonar.
    const next = await h.audio.play(items[0]!.exploreKey);
    expect(next.status).toBe('played');
  });

  it('Explore y Memoria: igual, la voz tardía se corta', async () => {
    const items = animalItems(catalog);
    const h = createAudioHarness([
      'in_animals-explore',
      'in_memory',
      ...items.map((i) => i.exploreKey),
    ]);
    await h.audio.unlock();
    const explore = new ExploreController({
      items,
      audio: h.audio,
      bus: createEventBus(),
      introKey: 'in_animals-explore',
      view: { bounce: () => undefined, setPlaying: () => undefined, markMissing: () => undefined },
    });
    explore.start();
    explore.dispose();
    await flush();
    expect(h.backend.live).toHaveLength(0);

    const memory = new MemoryController({
      items,
      audio: h.audio,
      bus: createEventBus(),
      rng: createRng(1),
      introKey: 'in_memory',
      view: noopView,
    });
    memory.start();
    memory.select(0);
    memory.dispose();
    await flush();
    expect(h.backend.live).toHaveLength(0);
  });
});
