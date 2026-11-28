import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalog } from '@content/index';
import { createRng } from '@domain/index';
import { createEventBus, type GameEvents } from '@game/EventBus';
import { animalItems, fruitItems } from '@game/activities/content';
import {
  FINISH_MS,
  MATCH_MS,
  MISMATCH_MS,
  MemoryController,
  type MemoryView,
} from '@game/activities/MemoryController';
import { createAudioHarness } from '../helpers/audioHarness';

const animals = animalItems(catalog);
const fruits = fruitItems(catalog);
const ALL = [...animals.map((i) => i.exploreKey), ...fruits.map((i) => i.exploreKey)];
const flush = async (n = 80) => {
  for (let i = 0; i < n; i++) await Promise.resolve();
};

function setup(items = animals, seed = 3) {
  const h = createAudioHarness(ALL);
  const bus = createEventBus();
  const calls: string[] = [];
  const events: { name: keyof GameEvents; payload: unknown }[] = [];
  for (const name of ['memory:progress', 'memory:complete'] as const)
    bus.on(name, (payload) => events.push({ name, payload }));
  const view: MemoryView = {
    deal: (cards) => calls.push(`deal:${cards.length}`),
    reveal: (i) => calls.push(`reveal:${i}`),
    hide: (is) => calls.push(`hide:${is.join(',')}`),
    match: (is) => calls.push(`match:${is.join(',')}`),
    showComplete: () => calls.push('complete'),
  };
  const c = new MemoryController({ items, audio: h.audio, bus, view, rng: createRng(seed) });
  c.start();
  const cards = c.snapshot.cards;
  /** Índices de cada pareja y de una carta de otra pareja. */
  const pairs = new Map<string, number[]>();
  for (const card of cards) pairs.set(card.itemId, [...(pairs.get(card.itemId) ?? []), card.index]);
  const groups = [...pairs.values()] as [number, number][];
  return { ...h, bus, c, calls, events, groups, cards };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('MemoryController: audio al descubrir', () => {
  it('muestra 8 cartas boca abajo y emite el progreso inicial', () => {
    const t = setup();
    expect(t.calls).toEqual(['deal:8']);
    expect(t.events[0]).toEqual({
      name: 'memory:progress',
      payload: { matched: 0, pairs: 4, failed: 0 },
    });
  });

  it('descubrir una carta reproduce SU grabación (animal: onomatopeya)', async () => {
    const t = setup(animals);
    const first = t.cards[0]!;
    t.c.select(0);
    await flush();
    expect(t.calls).toContain('reveal:0');
    expect(t.backend.started).toHaveLength(1);
    expect(t.backend.labelOf(0)).toBe(`an_${first.itemId}_onoma`);
    expect(t.net.calls).toContain(`/assets/audio/animals/onomatopoeia/${first.itemId}.mp3`);
  });

  it('con frutas reproduce el nombre grabado y nunca una onomatopeya', async () => {
    const t = setup(fruits);
    t.c.select(0);
    await flush();
    expect(t.backend.labelOf(0)).toBe(`fr_${t.cards[0]!.itemId}_name`);
    expect(t.net.calls.some((c) => c.includes('onoma'))).toBe(false);
  });

  it('cada carta descubierta suena; una voz a la vez (la anterior se corta)', async () => {
    const t = setup();
    t.c.select(t.groups[0]![0]);
    await flush();
    t.c.select(t.groups[1]![0]);
    await flush();
    expect(t.backend.started).toHaveLength(2);
    expect(t.backend.started[0]?.stopped).toBe(true);
    expect(t.backend.live).toHaveLength(1);
  });

  it('si falta la grabación no suena nada y el juego sigue', async () => {
    const h = createAudioHarness([]);
    const bus = createEventBus();
    const c = new MemoryController({
      items: animals,
      audio: h.audio,
      bus,
      rng: createRng(1),
      view: {
        deal: () => undefined,
        reveal: () => undefined,
        hide: () => undefined,
        match: () => undefined,
        showComplete: () => undefined,
      },
    });
    c.start();
    c.select(0);
    await flush();
    expect(h.backend.started).toHaveLength(0);
    expect(c.snapshot.faceUp).toEqual([0]);
  });
});

describe('MemoryController: bloqueo durante la comparación (sin condiciones de carrera)', () => {
  it('tras la 2.ª carta ningún toque se acepta hasta resolver', async () => {
    const t = setup();
    const [a, b] = [t.groups[0]![0], t.groups[1]![0]];
    t.c.select(a);
    t.c.select(b); // distinta pareja → comparación pendiente
    expect(t.c.snapshot.locked).toBe(true);
    const others = t.cards.map((c) => c.index).filter((i) => i !== a && i !== b);
    for (const i of others) t.c.select(i); // ráfaga de toques durante el bloqueo
    t.c.select(a);
    t.c.select(b);
    await flush();
    expect(t.c.snapshot.faceUp).toEqual([a, b]);
    expect(t.c.snapshot.flips).toBe(2);
    expect(t.calls.filter((c) => c.startsWith('reveal'))).toHaveLength(2);
    // Ni un sonido extra: solo pueden sonar las dos cartas descubiertas (la 1.ª puede cederle a la 2.ª).
    const allowed = new Set([a, b].map((i) => `an_${t.cards[i]!.itemId}_onoma`));
    expect(t.backend.started.length).toBeLessThanOrEqual(2);
    for (let i = 0; i < t.backend.started.length; i++)
      expect(allowed.has(t.backend.labelOf(i) ?? '')).toBe(true);
  });

  it('el bloqueo es síncrono: dos toques en el mismo instante no pueden colarse', () => {
    const t = setup();
    const [a, b] = [t.groups[0]![0], t.groups[1]![0]];
    const third = t.groups[2]![0];
    t.c.select(a);
    t.c.select(b);
    t.c.select(third); // mismo «tick» que el 2.º
    expect(t.c.snapshot.faceUp).toEqual([a, b]);
  });

  it('un fallo: las cartas se tapan tras la espera y se vuelve a aceptar', async () => {
    const t = setup();
    const [a, b] = [t.groups[0]![0], t.groups[1]![0]];
    t.c.select(a);
    t.c.select(b);
    await vi.advanceTimersByTimeAsync(MISMATCH_MS - 1);
    expect(t.c.snapshot.locked).toBe(true);
    expect(t.calls.some((c) => c.startsWith('hide'))).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(t.calls).toContain(`hide:${a},${b}`);
    expect(t.c.snapshot).toMatchObject({ locked: false, faceUp: [], failedAttempts: 1 });
    t.c.select(a); // vuelve a funcionar
    expect(t.c.snapshot.faceUp).toEqual([a]);
  });

  it('un acierto: la pareja se queda boca arriba tras una espera más corta', async () => {
    const t = setup();
    const [a, b] = t.groups[0]!;
    t.c.select(a);
    t.c.select(b);
    expect(MATCH_MS).toBeLessThan(MISMATCH_MS);
    await vi.advanceTimersByTimeAsync(MATCH_MS + 1);
    expect(t.calls).toContain(`match:${a},${b}`);
    expect(t.c.snapshot).toMatchObject({ matched: [a, b], locked: false, failedAttempts: 0 });
    // Las emparejadas ya no responden.
    t.c.select(a);
    expect(t.c.snapshot.faceUp).toEqual([]);
  });

  it('emite el progreso en cada comparación', async () => {
    const t = setup();
    const [a, b] = t.groups[0]!;
    t.c.select(a);
    t.c.select(b);
    await vi.advanceTimersByTimeAsync(MATCH_MS + 1);
    t.c.select(t.groups[1]![0]);
    t.c.select(t.groups[2]![0]);
    await vi.advanceTimersByTimeAsync(MISMATCH_MS + 1);
    const progress = t.events.filter((e) => e.name === 'memory:progress').map((e) => e.payload);
    expect(progress.at(-1)).toEqual({ matched: 1, pairs: 4, failed: 1 });
  });
});

describe('MemoryController: fin de partida y ciclo de vida', () => {
  async function playAll(t: ReturnType<typeof setup>, mistakes = 0) {
    for (let m = 0; m < mistakes; m++) {
      t.c.select(t.groups[0]![0]);
      t.c.select(t.groups[1]![0]);
      await vi.advanceTimersByTimeAsync(MISMATCH_MS + 1);
    }
    for (const [a, b] of t.groups) {
      t.c.select(a);
      t.c.select(b);
      await vi.advanceTimersByTimeAsync(MATCH_MS + 1);
    }
  }

  it('al emparejar todas: bloquea, muestra el final y emite el resumen', async () => {
    const t = setup();
    await playAll(t, 2);
    expect(t.c.snapshot.locked).toBe(true); // sin toques hasta el final
    await vi.advanceTimersByTimeAsync(FINISH_MS + 1);
    expect(t.calls.at(-1)).toBe('complete');
    const done = t.events.find((e) => e.name === 'memory:complete');
    expect(done?.payload).toEqual({
      summary: { pairs: 4, failedAttempts: 2, flips: 12, completed: true },
    });
    t.c.select(0);
    expect(t.c.snapshot.flips).toBe(12);
  });

  it('restart reparte una partida nueva y limpia el estado', async () => {
    const t = setup();
    await playAll(t);
    await vi.advanceTimersByTimeAsync(FINISH_MS + 1);
    t.c.restart();
    expect(t.c.snapshot).toMatchObject({
      matched: [],
      faceUp: [],
      locked: false,
      failedAttempts: 0,
      flips: 0,
    });
    expect(t.calls.filter((c) => c === 'deal:8')).toHaveLength(2);
  });

  it('restart durante una comparación cancela la pendiente (no resuelve la partida vieja)', async () => {
    const t = setup();
    t.c.select(t.groups[0]![0]);
    t.c.select(t.groups[1]![0]);
    t.c.restart();
    await vi.advanceTimersByTimeAsync(MISMATCH_MS * 3);
    expect(t.c.snapshot).toMatchObject({ faceUp: [], failedAttempts: 0, flips: 0 });
    expect(t.calls.some((c) => c.startsWith('hide'))).toBe(false);
  });

  it('dispose cancela las esperas y no emite nada más', async () => {
    const t = setup();
    t.c.select(t.groups[0]![0]);
    t.c.select(t.groups[1]![0]);
    t.c.dispose();
    const before = t.events.length;
    await vi.advanceTimersByTimeAsync(MISMATCH_MS * 3);
    expect(t.events).toHaveLength(before);
    t.c.select(0);
    expect(t.c.snapshot.flips).toBe(2);
  });
});
