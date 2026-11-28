import { MEDAL_IDS, type GameSave, type MedalId } from '../save/schema';

export { MEDAL_IDS };
export type { MedalId };

/** Cantidad de elementos del catálogo por mundo. */
export interface Totals {
  animals: number;
  fruits: number;
}

/**
 * Las seis medallas. Se evalúan SIEMPRE sobre el estado (no sobre el último evento): así el
 * resultado es idempotente y repetir partidas no puede concederlas dos veces ni quitarlas.
 */
export const MEDAL_RULES: Readonly<Record<MedalId, (save: GameSave, totals: Totals) => boolean>> = {
  /** Descubrir cualquier elemento. */
  'first-discovery': (s) =>
    s.progress.discovered.animals.length + s.progress.discovered.fruits.length > 0,
  /** Descubrir todos los animales. */
  'animals-explorer': (s, t) => t.animals > 0 && s.progress.discovered.animals.length >= t.animals,
  /** Descubrir todas las frutas. */
  'fruits-explorer': (s, t) => t.fruits > 0 && s.progress.discovered.fruits.length >= t.fruits,
  /** «Adivina» de animales con 3 estrellas (5 de 5 a la primera). */
  'sharp-ears': (s) => s.progress.levels['animals-guess'].stars === 3,
  /** «Adivina» de frutas con 3 estrellas. */
  'fruit-finder': (s) => s.progress.levels['fruits-guess'].stars === 3,
  /** Memoria con 3 estrellas en cualquier mundo. */
  'memory-master': (s) =>
    s.progress.levels['animals-memory'].stars === 3 ||
    s.progress.levels['fruits-memory'].stars === 3,
};

/** Concede las medallas cuya condición se cumple y que aún no se tenían. Devuelve las nuevas. */
export function grantMedals(
  save: GameSave,
  totals: Totals,
  day: string,
): { save: GameSave; added: MedalId[] } {
  const have = new Set(save.medals.map((m) => m.id));
  const added = MEDAL_IDS.filter((id) => !have.has(id) && MEDAL_RULES[id](save, totals));
  if (added.length === 0) return { save, added };
  return {
    save: { ...save, medals: [...save.medals, ...added.map((id) => ({ id, earnedDay: day }))] },
    added,
  };
}
