import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MEMORY_PAIRS,
  createRng,
  dealMemory,
  flip,
  isMemoryComplete,
  resolve,
  summarizeMemory,
  type MemoryState,
} from '@domain/index';
import { catalog } from '@content/index';
import { animalItems, fruitItems } from '@game/activities/content';

const candidates = animalItems(catalog).map((i) => ({ id: i.id, group: i.group }));
const fruitCands = fruitItems(catalog).map((i) => ({ id: i.id, group: i.group }));

/** Tablero fijo: [a a b b c c d d] para jugadas deterministas. */
const fixed = (): MemoryState => ({
  cards: ['a', 'a', 'b', 'b', 'c', 'c', 'd', 'd'].map((itemId, index) => ({ index, itemId })),
  faceUp: [],
  matched: [],
  locked: false,
  failedAttempts: 0,
  flips: 0,
});

describe('dealMemory', () => {
  it('empieza con cuatro parejas: 8 cartas, cada elemento exactamente dos veces', () => {
    expect(DEFAULT_MEMORY_PAIRS).toBe(4);
    const s = dealMemory(candidates, createRng(1));
    expect(s.cards).toHaveLength(8);
    const counts = new Map<string, number>();
    for (const c of s.cards) counts.set(c.itemId, (counts.get(c.itemId) ?? 0) + 1);
    expect(counts.size).toBe(4);
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
    expect(s.cards.map((c) => c.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(s).toMatchObject({
      faceUp: [],
      matched: [],
      locked: false,
      failedAttempts: 0,
      flips: 0,
    });
  });

  it('en 200 semillas: parejas de grupos distintos, animales y frutas, y barajado real', () => {
    const firstCards = new Set<string>();
    const groupOf = new Map([...candidates, ...fruitCands].map((c) => [c.id, c.group]));
    for (let seed = 1; seed <= 200; seed++) {
      for (const pool of [candidates, fruitCands]) {
        const s = dealMemory(pool, createRng(seed));
        const items = [...new Set(s.cards.map((c) => c.itemId))];
        expect(items).toHaveLength(4);
        expect(new Set(items.map((i) => groupOf.get(i))).size).toBe(4);
      }
      firstCards.add(dealMemory(candidates, createRng(seed)).cards[0]!.itemId);
    }
    expect(firstCards.size).toBeGreaterThan(8);
  });

  it('es reproducible por semilla y soporta más parejas', () => {
    expect(dealMemory(candidates, createRng(5))).toEqual(dealMemory(candidates, createRng(5)));
    expect(dealMemory(candidates, createRng(5))).not.toEqual(dealMemory(candidates, createRng(6)));
    expect(dealMemory(candidates, createRng(1), 6).cards).toHaveLength(12);
  });

  it('si faltan grupos distintos completa sin repetir elementos', () => {
    const sameGroup = candidates.slice(0, 5).map((c) => ({ ...c, group: 'x' }));
    const s = dealMemory(sameGroup, createRng(2), 4);
    expect(new Set(s.cards.map((c) => c.itemId)).size).toBe(4);
  });

  it('falla de forma explícita con datos inválidos', () => {
    expect(() => dealMemory(candidates.slice(0, 3), createRng(1))).toThrow(/Se necesitan 4/);
    expect(() => dealMemory(candidates, createRng(1), 1)).toThrow(/al menos 2/);
    expect(() => dealMemory(candidates, createRng(1), 2.5)).toThrow(/al menos 2/);
    expect(() => dealMemory([...candidates, candidates[0]!], createRng(1))).toThrow(/duplicado/);
  });
});

describe('flip / resolve (máquina de estados)', () => {
  it('la primera carta queda boca arriba sin bloquear', () => {
    const r = flip(fixed(), 0);
    expect(r.outcome).toBe('first');
    expect(r.state).toMatchObject({ faceUp: [0], locked: false, flips: 1 });
  });

  it('la segunda carta BLOQUEA el tablero hasta resolver', () => {
    const second = flip(flip(fixed(), 0).state, 2);
    expect(second.outcome).toBe('second');
    expect(second.state.locked).toBe(true);
    expect(second.state.faceUp).toEqual([0, 2]);
  });

  it('durante la comparación toda jugada se ignora y devuelve el mismo estado (sin carreras)', () => {
    const locked = flip(flip(fixed(), 0).state, 2).state;
    for (const i of [1, 3, 4, 5, 6, 7, 0, 2, -1, 99]) {
      const r = flip(locked, i);
      expect(r.outcome).toBe('ignored');
      expect(r.state).toBe(locked);
    }
    expect(locked.flips).toBe(2);
  });

  it('una pareja igual queda emparejada y desbloquea', () => {
    const locked = flip(flip(fixed(), 0).state, 1).state;
    const r = resolve(locked);
    expect(r.matched).toBe(true);
    expect(r.pair).toEqual([0, 1]);
    expect(r.state).toMatchObject({
      faceUp: [],
      matched: [0, 1],
      locked: false,
      failedAttempts: 0,
    });
  });

  it('una pareja distinta se tapa, cuenta un fallo y desbloquea', () => {
    const r = resolve(flip(flip(fixed(), 0).state, 2).state);
    expect(r.matched).toBe(false);
    expect(r.state).toMatchObject({ faceUp: [], matched: [], locked: false, failedAttempts: 1 });
  });

  it('ignora la misma carta dos veces, las emparejadas, índices inválidos y NaN', () => {
    const one = flip(fixed(), 3).state;
    expect(flip(one, 3).outcome).toBe('ignored');
    const matched = resolve(flip(flip(fixed(), 0).state, 1).state).state;
    expect(flip(matched, 0).outcome).toBe('ignored');
    for (const bad of [-1, 8, 1.5, Number.NaN, Number.POSITIVE_INFINITY])
      expect(flip(fixed(), bad).outcome).toBe('ignored');
  });

  it('resolve sin comparación pendiente no hace nada', () => {
    const s = fixed();
    expect(resolve(s)).toEqual({ state: s, matched: null, pair: [] });
    const one = flip(s, 0).state;
    expect(resolve(one).matched).toBeNull();
  });

  it('es inmutable', () => {
    const s = fixed();
    const snap = JSON.stringify(s);
    flip(s, 0);
    resolve(flip(flip(s, 0).state, 2).state);
    expect(JSON.stringify(s)).toBe(snap);
  });

  it('partida completa: 4 parejas sin fallos = 8 descubrimientos y se completa', () => {
    let s = fixed();
    for (const [a, b] of [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
    ] as const) {
      s = flip(flip(s, a).state, b).state;
      s = resolve(s).state;
    }
    expect(isMemoryComplete(s)).toBe(true);
    expect(summarizeMemory(s)).toEqual({ pairs: 4, failedAttempts: 0, flips: 8, completed: true });
  });

  it('con fallos cuenta cada comparación fallida; siempre se puede terminar', () => {
    let s = fixed();
    // 3 fallos (a-b, c-d, a-c) y luego todas las parejas.
    for (const [a, b] of [
      [0, 2],
      [4, 6],
      [1, 4],
    ] as const) {
      s = resolve(flip(flip(s, a).state, b).state).state;
    }
    for (const [a, b] of [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
    ] as const) {
      s = resolve(flip(flip(s, a).state, b).state).state;
    }
    expect(summarizeMemory(s)).toMatchObject({ failedAttempts: 3, completed: true, flips: 14 });
  });

  it('aleatorio: cualquier secuencia de jugadas válida termina y mantiene los invariantes', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const rng = createRng(seed);
      let s = dealMemory(candidates, rng);
      let guard = 0;
      while (!isMemoryComplete(s) && guard++ < 500) {
        const r = flip(s, Math.floor(rng() * 8));
        s = r.state;
        if (s.locked) s = resolve(s).state;
        expect(s.faceUp.length).toBeLessThanOrEqual(2);
        expect(s.matched.length % 2).toBe(0);
        expect(new Set([...s.faceUp, ...s.matched]).size).toBe(s.faceUp.length + s.matched.length);
      }
      expect(isMemoryComplete(s)).toBe(true);
    }
  });
});
