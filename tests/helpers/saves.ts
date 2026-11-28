import {
  RewardsEngine,
  createDefaultSave,
  type GameSave,
  type GuessSummary,
  type MemorySummary,
} from '@domain/index';

export const DAY = '2026-11-27';
export const TOTALS = { animals: 15, fruits: 12 };
export const engine = new RewardsEngine(TOTALS);
export const fresh = (): GameSave => createDefaultSave(DAY, '0.1.0');

/** Resumen de una partida de «adivina» terminada con `firstTry` aciertos a la primera. */
export const guessSummary = (firstTry: number, total = 5, wrong = 0): GuessSummary => ({
  total,
  solved: total,
  firstTryCorrect: firstTry,
  wrongAttempts: wrong,
  completed: true,
  questions: Array.from({ length: total }, (_, i) => ({
    targetId: `item${String.fromCharCode(97 + (i % 26))}${String(i).padStart(2, '0')}`.slice(0, 8),
    wrongIds: [],
    solved: true,
    firstTry: i < firstTry,
  })),
});

export const memorySummary = (failed: number, pairs = 4): MemorySummary => ({
  pairs,
  failedAttempts: failed,
  flips: pairs * 2 + failed * 2,
  completed: true,
});

type Guess = Extract<Parameters<RewardsEngine['recordGuess']>[1], string>;
type Memory = Extract<Parameters<RewardsEngine['recordMemory']>[1], string>;

/** Aplica una partida y devuelve solo el guardado (los tests de resultados usan `engine` directo). */
export const playGuess = (save: GameSave, activity: Guess, firstTry: number, day = DAY): GameSave =>
  engine.recordGuess(save, activity, guessSummary(firstTry), day)?.save ?? save;
export const playMemory = (save: GameSave, activity: Memory, failed: number, day = DAY): GameSave =>
  engine.recordMemory(save, activity, memorySummary(failed), day)?.save ?? save;
