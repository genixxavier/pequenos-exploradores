import { starsForGuess } from '../rewards/rules';
import { SAVE_SCHEMA_VERSION } from './schema';

/**
 * Migraciones puras `vN → vN+1` (DATA-MODEL §4.5), registradas en orden. Cada una tiene su
 * guardado de ejemplo de esa versión en las pruebas.
 */
export interface Migration {
  /** Versión de entrada. Produce `from + 1`. */
  from: number;
  migrate: (data: unknown) => unknown;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const rec = (v: unknown): Rec => (isRec(v) ? v : {});
const num = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/**
 * v1 → v2:
 *  - `achievements` pasa a llamarse `medals` (y se añade `memory-master`, sin concederla).
 *  - Nuevos niveles de memoria y contadores `memoryGames`/`memoryMistakes` a 0.
 *  - Las estrellas de «adivina» se recalculan con la regla nueva (3 solo con 5/5; 2 con ≥ 3/5)
 *    a partir del mejor resultado guardado, para que el progreso sea coherente. No se pierde
 *    ningún dato de progreso: descubiertos, partidas, mejores resultados y medallas se conservan.
 */
function v1ToV2(data: unknown): unknown {
  const d = rec(data);
  const progress = rec(d.progress);
  const levels = { ...rec(progress.levels) };

  for (const id of ['animals-guess', 'fruits-guess']) {
    const level = rec(levels[id]);
    if (Object.keys(level).length === 0) continue;
    const plays = num(level.plays);
    levels[id] = {
      ...level,
      stars: plays > 0 ? starsForGuess(num(level.bestScore), 5) : 0,
    };
  }
  for (const id of ['animals-memory', 'fruits-memory'])
    levels[id] = { stars: 0, bestScore: 0, plays: 0, completions: 0 };

  const sessions: unknown[] = Array.isArray(d.recentSessions)
    ? (d.recentSessions as unknown[])
    : [];
  const { achievements, ...rest } = d;
  return {
    ...rest,
    schemaVersion: 2,
    progress: { ...progress, levels },
    medals: Array.isArray(achievements) ? achievements : [],
    stats: { ...rec(d.stats), memoryGames: 0, memoryMistakes: 0 },
    recentSessions: sessions.map((s) =>
      isRec(s) && s.kind === 'guess'
        ? { ...s, stars: starsForGuess(num(s.firstTry), num(s.total, 5)) }
        : s,
    ),
  };
}

export const MIGRATIONS: readonly Migration[] = [{ from: 1, migrate: v1ToV2 }];

export type MigrateResult =
  | { ok: true; data: unknown; steps: number }
  | { ok: false; reason: 'missing-migration' | 'failed'; at: number };

/** Aplica en orden todas las migraciones desde `from` hasta `target`. No muta la entrada. */
export function migrate(
  data: unknown,
  from: number,
  registry: readonly Migration[] = MIGRATIONS,
  target: number = SAVE_SCHEMA_VERSION,
): MigrateResult {
  let current = data;
  let version = from;
  let steps = 0;
  while (version < target) {
    const step = registry.find((m) => m.from === version);
    if (!step) return { ok: false, reason: 'missing-migration', at: version };
    try {
      current = step.migrate(structuredClone(current));
    } catch {
      return { ok: false, reason: 'failed', at: version };
    }
    version += 1;
    steps += 1;
  }
  return { ok: true, data: current, steps };
}
