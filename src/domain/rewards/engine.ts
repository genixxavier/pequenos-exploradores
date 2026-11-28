import type { GuessSummary } from '../guess';
import type { MemorySummary } from '../memory';
import {
  MAX_RECENT_SESSIONS,
  LEVEL_IDS,
  type GameSave,
  type LevelId,
  type LevelProgress,
  type MedalId,
  type Session,
} from '../save/schema';
import { grantMedals, MEDAL_IDS, type Totals } from './medals';
import { memoryScore, starsForExplore, starsForGuess, starsForMemory } from './rules';

export type World = 'animals' | 'fruits';
export type RoundKind = 'explore' | 'guess' | 'memory';
type ActivityOf<K extends RoundKind> = Extract<LevelId, `${string}-${K}`>;

export const worldOf = (activity: LevelId): World =>
  activity.startsWith('fruits') ? 'fruits' : 'animals';
export const kindOf = (activity: LevelId): RoundKind =>
  activity.endsWith('-explore') ? 'explore' : activity.endsWith('-guess') ? 'guess' : 'memory';

/** Lo que se muestra al terminar una actividad. Solo en memoria: no se guarda. */
export interface RoundResult {
  activity: LevelId;
  kind: RoundKind;
  /** Estrellas de ESTA partida. */
  stars: number;
  /** Mejores estrellas del nivel tras la partida (nunca bajan). */
  bestStars: number;
  previousBestStars: number;
  /** Mejoró el mejor resultado (estrellas o puntuación). */
  newBest: boolean;
  /** Estrellas acumuladas en total (mejor de cada nivel, sin duplicar repeticiones). */
  totalStars: number;
  /** Estrellas nuevas que esta partida añadió al total (0 si repites sin mejorar). */
  starsGained: number;
  /** Medallas ganadas con esta partida. */
  medals: MedalId[];
  /** Aciertos a la primera / total (adivina). */
  firstTry?: number;
  total?: number;
  /** Comparaciones fallidas / parejas (memoria). */
  failed?: number;
  pairs?: number;
}

export interface Outcome {
  save: GameSave;
  result: RoundResult;
}

const withDay = (save: GameSave, day: string): GameSave => ({ ...save, updatedDay: day });

const patchLevel = (
  save: GameSave,
  id: LevelId,
  f: (l: LevelProgress) => LevelProgress,
): GameSave => ({
  ...save,
  progress: {
    ...save.progress,
    levels: { ...save.progress.levels, [id]: f(save.progress.levels[id]) },
  },
});

const pushSession = (save: GameSave, session: Session): GameSave => ({
  ...save,
  recentSessions: [...save.recentSessions, session].slice(-MAX_RECENT_SESSIONS),
});

/**
 * Motor de recompensas: estrellas, mejores resultados, estrellas acumuladas y medallas.
 * Cada actividad tiene sus PROPIAS reglas y su progreso: solo explorar descubre elementos;
 * adivina y memoria suman sus estrellas y mejores resultados. Funciones puras sobre `GameSave` (inmutables): sin Phaser, sin React, sin DOM, sin reloj
 * (el día llega como argumento) y sin almacenamiento.
 */
export class RewardsEngine {
  constructor(private readonly totals: Totals) {}

  /** Estrellas acumuladas: suma del MEJOR resultado de cada nivel. Repetir no suma dos veces. */
  totalStars(save: GameSave): number {
    return LEVEL_IDS.reduce((sum, id) => sum + save.progress.levels[id].stars, 0);
  }

  /** Máximo posible de estrellas acumuladas. */
  get maxStars(): number {
    return LEVEL_IDS.length * 3;
  }

  medals(save: GameSave): { id: MedalId; earned: boolean; earnedDay?: string }[] {
    return MEDAL_IDS.map((id) => {
      const got = save.medals.find((m) => m.id === id);
      return got ? { id, earned: true, earnedDay: got.earnedDay } : { id, earned: false };
    });
  }

  /** Descubrir un elemento (tocarlo en «explora»). Repetirlo devuelve el MISMO objeto. */
  discover(save: GameSave, world: World, itemId: string, day: string): GameSave {
    const added = this.addDiscovered(save, world, [itemId]);
    if (added === save) return save;
    return withDay(this.refreshExplore(added, world, day), day);
  }

  /** Cierra una visita a «explora» en la que se tocó algo. `null` si no hay nada que registrar. */
  finishExplore(save: GameSave, activity: ActivityOf<'explore'>, day: string): Outcome | null {
    const world = worldOf(activity);
    const found = save.progress.discovered[world].length;
    if (found === 0) return null;
    const total = this.totals[world];
    const before = save.progress.levels[activity];
    const gameStars = starsForExplore(found, total);
    const beforeTotal = this.totalStars(save);

    let next = patchLevel(save, activity, (l) => ({
      ...l,
      plays: l.plays + 1,
      stars: Math.max(l.stars, gameStars),
      bestScore: Math.max(l.bestScore, found),
    }));
    next = { ...next, stats: { ...next.stats, exploreSessions: next.stats.exploreSessions + 1 } };
    next = pushSession(next, {
      kind: 'explore',
      day,
      activity,
      stars: gameStars,
      discovered: found,
      total,
    });
    const granted = grantMedals(next, this.totals, day);
    return {
      save: withDay(granted.save, day),
      result: this.result(
        activity,
        gameStars,
        before,
        found,
        beforeTotal,
        granted.save,
        granted.added,
      ),
    };
  }

  /** Registra una partida de «adivina». `null` si no se completó. */
  recordGuess(
    save: GameSave,
    activity: ActivityOf<'guess'>,
    s: GuessSummary,
    day: string,
  ): Outcome | null {
    if (!s.completed) return null;
    const before = save.progress.levels[activity];
    const beforeTotal = this.totalStars(save);
    const gameStars = starsForGuess(s.firstTryCorrect, s.total);

    let next = patchLevel(save, activity, (l) => ({
      plays: l.plays + 1,
      completions: l.completions + 1,
      stars: Math.max(l.stars, gameStars),
      bestScore: Math.max(l.bestScore, s.firstTryCorrect),
    }));
    next = {
      ...next,
      stats: {
        ...next.stats,
        roundsPlayed: next.stats.roundsPlayed + 1,
        firstTryCorrect: next.stats.firstTryCorrect + s.firstTryCorrect,
        wrongAttempts: next.stats.wrongAttempts + s.wrongAttempts,
      },
    };
    next = pushSession(next, {
      kind: 'guess',
      day,
      activity,
      stars: gameStars,
      firstTry: s.firstTryCorrect,
      wrong: s.wrongAttempts,
      total: s.total,
    });
    const granted = grantMedals(next, this.totals, day);
    return {
      save: withDay(granted.save, day),
      result: {
        ...this.result(
          activity,
          gameStars,
          before,
          s.firstTryCorrect,
          beforeTotal,
          granted.save,
          granted.added,
        ),
        firstTry: s.firstTryCorrect,
        total: s.total,
      },
    };
  }

  /** Registra una partida de «memoria». `null` si no se completó. */
  recordMemory(
    save: GameSave,
    activity: ActivityOf<'memory'>,
    s: MemorySummary,
    day: string,
  ): Outcome | null {
    if (!s.completed) return null;
    const before = save.progress.levels[activity];
    const beforeTotal = this.totalStars(save);
    const gameStars = starsForMemory(s.failedAttempts, s.pairs);
    const score = memoryScore(s.failedAttempts, s.pairs);

    let next = patchLevel(save, activity, (l) => ({
      plays: l.plays + 1,
      completions: l.completions + 1,
      stars: Math.max(l.stars, gameStars),
      bestScore: Math.max(l.bestScore, score),
    }));
    next = {
      ...next,
      stats: {
        ...next.stats,
        memoryGames: next.stats.memoryGames + 1,
        memoryMistakes: next.stats.memoryMistakes + s.failedAttempts,
      },
    };
    next = pushSession(next, {
      kind: 'memory',
      day,
      activity,
      stars: gameStars,
      pairs: s.pairs,
      failed: s.failedAttempts,
    });
    const granted = grantMedals(next, this.totals, day);
    return {
      save: withDay(granted.save, day),
      result: {
        ...this.result(
          activity,
          gameStars,
          before,
          score,
          beforeTotal,
          granted.save,
          granted.added,
        ),
        failed: s.failedAttempts,
        pairs: s.pairs,
      },
    };
  }

  private result(
    activity: LevelId,
    stars: number,
    before: LevelProgress,
    score: number,
    totalBefore: number,
    after: GameSave,
    medals: MedalId[],
  ): RoundResult {
    const level = after.progress.levels[activity];
    const totalStars = this.totalStars(after);
    return {
      activity,
      kind: kindOf(activity),
      stars,
      bestStars: level.stars,
      previousBestStars: before.stars,
      newBest: stars > before.stars || score > before.bestScore,
      totalStars,
      starsGained: totalStars - totalBefore,
      medals,
    };
  }

  private addDiscovered(save: GameSave, world: World, ids: readonly string[]): GameSave {
    const current = save.progress.discovered[world];
    const fresh = ids.filter((id, i) => !current.includes(id) && ids.indexOf(id) === i);
    if (fresh.length === 0) return save;
    return {
      ...save,
      progress: {
        ...save.progress,
        discovered: { ...save.progress.discovered, [world]: [...current, ...fresh] },
      },
    };
  }

  /** Recalcula estrellas/mejor resultado de «explora» tras descubrir elementos. */
  private refreshExplore(save: GameSave, world: World, day: string): GameSave {
    const id: LevelId = `${world}-explore`;
    const found = save.progress.discovered[world].length;
    const next = patchLevel(save, id, (l) => ({
      ...l,
      stars: Math.max(l.stars, starsForExplore(found, this.totals[world])),
      bestScore: Math.max(l.bestScore, found),
      completions:
        this.totals[world] > 0 && found >= this.totals[world]
          ? Math.max(l.completions, 1)
          : l.completions,
    }));
    return grantMedals(next, this.totals, day).save;
  }
}
