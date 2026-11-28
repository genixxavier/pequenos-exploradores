/**
 * Reglas de estrellas, SEPARADAS por tipo de actividad. Terminar una partida da siempre ≥ 1
 * estrella; nunca hay penalización. (Decisión C1 «estrellas vs pegatinas»: sigue abierta.)
 */
export const MAX_STARS = 3;

const clamp = (n: number, lo: number, hi: number): number =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.trunc(n))) : lo;

/**
 * «Adivina» (partidas de `total` preguntas, normalmente 5):
 * 1 estrella por completar · 2 con ≥ 3/5 a la primera (60 %) · 3 con todas a la primera.
 */
export function starsForGuess(firstTry: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 1;
  const ok = clamp(firstTry, 0, total);
  if (ok === total) return 3;
  return ok >= Math.ceil((total * 3) / 5) ? 2 : 1;
}

/**
 * «Explora»: no se «completa», se descubre. 1/2/3 estrellas al descubrir un tercio, dos
 * tercios y todos los elementos del mundo.
 */
export function starsForExplore(discovered: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  const found = clamp(discovered, 0, total);
  return Math.min(MAX_STARS, Math.floor((MAX_STARS * found) / total));
}

/**
 * «Memoria» (`pairs` parejas, hoy 4): 1 estrella por completar · 2 con ≤ 2·parejas
 * comparaciones fallidas · 3 con ≤ parejas − 1 (≤ 3 fallos con 4 parejas).
 */
export function starsForMemory(failedAttempts: number, pairs: number): number {
  if (!Number.isFinite(pairs) || pairs < 1) return 1;
  const failed = clamp(failedAttempts, 0, Number.MAX_SAFE_INTEGER);
  if (failed <= pairs - 1) return 3;
  return failed <= 2 * pairs ? 2 : 1;
}

/** Mejor resultado de memoria: % de comparaciones acertadas (100 = ningún fallo). */
export function memoryScore(failedAttempts: number, pairs: number): number {
  if (!Number.isFinite(pairs) || pairs < 1) return 0;
  const failed = clamp(failedAttempts, 0, Number.MAX_SAFE_INTEGER);
  return Math.round((100 * pairs) / (pairs + failed));
}
