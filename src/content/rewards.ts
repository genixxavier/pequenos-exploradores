/**
 * Felicitaciones GRABADAS (ASSET-MANIFEST §6.1). Se reutilizan solo frases ya aprobadas de
 * `vo_praise_*`; no se inventan textos nuevos. Ninguna usa lenguaje negativo.
 */
export const STAR_PRAISE_KEY: Readonly<Record<1 | 2 | 3, string>> = {
  1: 'vo_praise_02', // «¡Lo lograste!»
  2: 'vo_praise_01', // «¡Muy bien!»
  3: 'vo_praise_05', // «¡Perfecto!»
};

/** Al ganar una medalla. */
export const MEDAL_PRAISE_KEY = 'vo_praise_04'; // «¡Genial!»

/** Felicitación que corresponde a unas estrellas (0 → ninguna). */
export function praiseKeyForStars(stars: number): string | undefined {
  return stars === 1 || stars === 2 || stars === 3 ? STAR_PRAISE_KEY[stars] : undefined;
}
