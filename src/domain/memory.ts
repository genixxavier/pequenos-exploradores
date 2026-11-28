import { shuffle, type Rng } from './rng';

/** Parejas con las que empieza el juego de memoria (se amplía en versiones posteriores). */
export const DEFAULT_MEMORY_PAIRS = 4;

export interface MemoryCandidate {
  id: string;
  /** Grupo de «parecido»: las parejas del reparto son de grupos distintos. */
  group: string;
}

export interface MemoryCard {
  /** Posición en el tablero (0..2·parejas−1). */
  index: number;
  itemId: string;
}

/**
 * Estado del tablero. Máquina de estados PURA e inmutable: es la única verdad sobre qué carta
 * está boca arriba, emparejada o bloqueada; la escena solo la dibuja y el controlador temporiza.
 */
export interface MemoryState {
  cards: readonly MemoryCard[];
  /** Cartas boca arriba aún sin emparejar (0, 1 o 2). */
  faceUp: readonly number[];
  matched: readonly number[];
  /** `true` mientras se comparan dos cartas: ninguna interacción se acepta hasta `resolve`. */
  locked: boolean;
  /** Comparaciones fallidas (no hay penalización: solo cuenta para las estrellas). */
  failedAttempts: number;
  /** Cartas descubiertas en total. */
  flips: number;
}

/** Reparto: `pairs` elementos distintos, de grupos distintos si es posible, dos cartas cada uno, barajadas. */
export function dealMemory(
  candidates: readonly MemoryCandidate[],
  rng: Rng,
  pairs: number = DEFAULT_MEMORY_PAIRS,
): MemoryState {
  if (!Number.isInteger(pairs) || pairs < 2) throw new Error('Se necesitan al menos 2 parejas');
  if (new Set(candidates.map((c) => c.id)).size !== candidates.length)
    throw new Error('Candidatos con id duplicado');
  if (candidates.length < pairs)
    throw new Error(`Se necesitan ${pairs} elementos y hay ${candidates.length}`);

  const chosen: MemoryCandidate[] = [];
  const groups = new Set<string>();
  const pool = shuffle(candidates, rng);
  for (const c of pool) {
    if (chosen.length === pairs) break;
    if (!groups.has(c.group)) {
      groups.add(c.group);
      chosen.push(c);
    }
  }
  // Si no hay grupos suficientes se completa con el resto (nunca se repite un elemento).
  for (const c of pool) {
    if (chosen.length === pairs) break;
    if (!chosen.includes(c)) chosen.push(c);
  }
  const deck = shuffle(
    chosen.flatMap((c) => [c.id, c.id]),
    rng,
  );
  return {
    cards: deck.map((itemId, index) => ({ index, itemId })),
    faceUp: [],
    matched: [],
    locked: false,
    failedAttempts: 0,
    flips: 0,
  };
}

export type FlipOutcome =
  /** No se hizo nada: bloqueado, ya descubierta, emparejada, inexistente o partida terminada. */
  | 'ignored'
  /** Primera carta de la comparación. */
  | 'first'
  /** Segunda carta: el estado queda bloqueado hasta `resolve`. */
  | 'second';

export interface FlipResult {
  state: MemoryState;
  outcome: FlipOutcome;
}

const ignored = (state: MemoryState): FlipResult => ({ state, outcome: 'ignored' });

/** Descubre una carta. Rechaza (mismo objeto) todo lo que no sea una jugada válida. */
export function flip(state: MemoryState, index: number): FlipResult {
  if (state.locked) return ignored(state);
  if (!Number.isInteger(index) || index < 0 || index >= state.cards.length) return ignored(state);
  if (state.faceUp.includes(index) || state.matched.includes(index)) return ignored(state);

  const faceUp = [...state.faceUp, index];
  const next: MemoryState = {
    ...state,
    faceUp,
    flips: state.flips + 1,
    locked: faceUp.length === 2,
  };
  return { state: next, outcome: faceUp.length === 2 ? 'second' : 'first' };
}

export interface ResolveResult {
  state: MemoryState;
  /** `null` si no había nada que resolver. */
  matched: boolean | null;
  /** Cartas implicadas en la comparación. */
  pair: readonly number[];
}

/** Resuelve la comparación pendiente: empareja o vuelve a tapar, y desbloquea. */
export function resolve(state: MemoryState): ResolveResult {
  if (!state.locked || state.faceUp.length !== 2) return { state, matched: null, pair: [] };
  const [a, b] = state.faceUp as readonly [number, number];
  const same = state.cards[a]?.itemId === state.cards[b]?.itemId;
  return {
    state: {
      ...state,
      faceUp: [],
      matched: same ? [...state.matched, a, b] : state.matched,
      failedAttempts: same ? state.failedAttempts : state.failedAttempts + 1,
      locked: false,
    },
    matched: same,
    pair: [a, b],
  };
}

export const isMemoryComplete = (s: MemoryState): boolean =>
  s.cards.length > 0 && s.matched.length === s.cards.length;

export const memoryPairs = (s: MemoryState): number => s.cards.length / 2;

export interface MemorySummary {
  pairs: number;
  /** Comparaciones fallidas. */
  failedAttempts: number;
  flips: number;
  completed: boolean;
}

export function summarizeMemory(s: MemoryState): MemorySummary {
  return {
    pairs: memoryPairs(s),
    failedAttempts: s.failedAttempts,
    flips: s.flips,
    completed: isMemoryComplete(s),
  };
}
