import { describe, expect, it } from 'vitest';
import {
  LEVEL_IDS,
  MEDAL_IDS,
  RewardsEngine,
  SaveGameSchema,
  createRng,
  memoryScore,
  starsForExplore,
  starsForGuess,
  starsForMemory,
  type GameSave,
  type MedalId,
} from '@domain/index';
import {
  DAY,
  TOTALS,
  engine,
  fresh,
  guessSummary,
  memorySummary,
  playGuess,
  playMemory,
} from '../helpers/saves';

const ids = (s: GameSave): MedalId[] => s.medals.map((m) => m.id);

describe('estrellas de «adivina» (5 preguntas)', () => {
  it.each([
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 2],
    [4, 2],
    [5, 3],
  ])('%i de 5 a la primera → %i estrella(s)', (firstTry, stars) => {
    expect(starsForGuess(firstTry, 5)).toBe(stars);
  });

  it('terminar siempre da al menos 1 estrella; solo 5/5 da 3', () => {
    for (let ft = 0; ft <= 5; ft++) {
      expect(starsForGuess(ft, 5)).toBeGreaterThanOrEqual(1);
      expect(starsForGuess(ft, 5) === 3).toBe(ft === 5);
    }
  });

  it('límites: valores fuera de rango, NaN, total 0 y otros tamaños de partida', () => {
    expect(starsForGuess(-3, 5)).toBe(1);
    expect(starsForGuess(99, 5)).toBe(3); // se acota a total
    expect(starsForGuess(Number.NaN, 5)).toBe(1);
    expect(starsForGuess(2, 0)).toBe(1);
    expect(starsForGuess(2, Number.NaN)).toBe(1);
    expect(starsForGuess(1, 1)).toBe(3);
    expect(starsForGuess(3, 10)).toBe(1);
    expect(starsForGuess(6, 10)).toBe(2);
    expect(starsForGuess(10, 10)).toBe(3);
  });
});

describe('estrellas de «explora» (regla propia)', () => {
  it.each([
    [0, 0],
    [4, 0],
    [5, 1],
    [9, 1],
    [10, 2],
    [14, 2],
    [15, 3],
  ])('%i de 15 descubiertos → %i estrella(s)', (found, stars) => {
    expect(starsForExplore(found, 15)).toBe(stars);
  });

  it('límites: acotado a 0..total, sin elementos o NaN', () => {
    expect(starsForExplore(-1, 15)).toBe(0);
    expect(starsForExplore(99, 15)).toBe(3);
    expect(starsForExplore(3, 0)).toBe(0);
    expect(starsForExplore(Number.NaN, 15)).toBe(0);
    expect(starsForExplore(12, 12)).toBe(3);
  });
});

describe('estrellas de «memoria» (regla propia, 4 parejas)', () => {
  it.each([
    [0, 3],
    [3, 3],
    [4, 2],
    [8, 2],
    [9, 1],
    [50, 1],
  ])('%i comparaciones fallidas → %i estrella(s)', (failed, stars) => {
    expect(starsForMemory(failed, 4)).toBe(stars);
  });

  it('límites: negativos, NaN, parejas inválidas y otros tamaños', () => {
    expect(starsForMemory(-5, 4)).toBe(3);
    expect(starsForMemory(Number.NaN, 4)).toBe(3);
    expect(starsForMemory(0, 0)).toBe(1);
    expect(starsForMemory(2, 6)).toBe(3); // ≤ parejas − 1
    expect(starsForMemory(12, 6)).toBe(2);
    expect(starsForMemory(13, 6)).toBe(1);
  });

  it('la puntuación es el % de aciertos y baja al fallar más', () => {
    expect(memoryScore(0, 4)).toBe(100);
    expect(memoryScore(4, 4)).toBe(50);
    expect(memoryScore(12, 4)).toBe(25);
    expect(memoryScore(1, 4)).toBeGreaterThan(memoryScore(2, 4));
    expect(memoryScore(2, 0)).toBe(0);
  });

  it('las reglas son independientes: los mismos números dan resultados distintos por actividad', () => {
    expect(starsForGuess(3, 5)).toBe(2);
    expect(starsForMemory(3, 4)).toBe(3);
    expect(starsForExplore(3, 15)).toBe(0);
  });
});

describe('RewardsEngine: resultado de una partida', () => {
  it('«adivina» devuelve estrellas, mejor, total y estrellas ganadas', () => {
    const out = engine.recordGuess(fresh(), 'animals-guess', guessSummary(4, 5, 2), DAY)!;
    expect(out.result).toMatchObject({
      activity: 'animals-guess',
      kind: 'guess',
      stars: 2,
      bestStars: 2,
      previousBestStars: 0,
      newBest: true,
      totalStars: 2,
      starsGained: 2,
      firstTry: 4,
      total: 5,
    });
    expect(out.save.progress.levels['animals-guess']).toEqual({
      stars: 2,
      bestScore: 4,
      plays: 1,
      completions: 1,
    });
    expect(out.save.stats).toMatchObject({ roundsPlayed: 1, firstTryCorrect: 4, wrongAttempts: 2 });
  });

  it('«memoria» devuelve estrellas y guarda el mejor resultado como porcentaje', () => {
    const out = engine.recordMemory(fresh(), 'fruits-memory', memorySummary(2), DAY)!;
    expect(out.result).toMatchObject({
      kind: 'memory',
      stars: 3,
      failed: 2,
      pairs: 4,
      totalStars: 3,
    });
    expect(out.save.progress.levels['fruits-memory']).toEqual({
      stars: 3,
      bestScore: 67,
      plays: 1,
      completions: 1,
    });
    expect(out.save.stats).toMatchObject({ memoryGames: 1, memoryMistakes: 2 });
    expect(out.save.recentSessions.at(-1)).toEqual({
      kind: 'memory',
      day: DAY,
      activity: 'fruits-memory',
      stars: 3,
      pairs: 4,
      failed: 2,
    });
  });

  it('las partidas sin terminar no se registran (null) y no cambian el guardado', () => {
    const s = fresh();
    expect(
      engine.recordGuess(s, 'animals-guess', { ...guessSummary(5), completed: false }, DAY),
    ).toBeNull();
    expect(
      engine.recordMemory(s, 'animals-memory', { ...memorySummary(0), completed: false }, DAY),
    ).toBeNull();
    expect(engine.finishExplore(s, 'animals-explore', DAY)).toBeNull();
  });

  it('«explora»: el resultado usa su regla y suma una visita', () => {
    let s = fresh();
    for (let i = 0; i < 5; i++) s = engine.discover(s, 'animals', `a${i}xx`, DAY);
    const out = engine.finishExplore(s, 'animals-explore', DAY)!;
    expect(out.result).toMatchObject({ kind: 'explore', stars: 1, totalStars: 1 });
    expect(out.save.stats.exploreSessions).toBe(1);
    expect(out.save.progress.levels['animals-explore'].plays).toBe(1);
  });
});

describe('mejor resultado y estrellas acumuladas sin duplicados', () => {
  it('el mejor resultado se conserva siempre: una partida peor no lo baja', () => {
    let s = playGuess(fresh(), 'animals-guess', 5);
    const after = engine.recordGuess(s, 'animals-guess', guessSummary(0, 5, 9), DAY)!;
    s = after.save;
    expect(s.progress.levels['animals-guess']).toMatchObject({ stars: 3, bestScore: 5, plays: 2 });
    expect(after.result).toMatchObject({
      stars: 1,
      bestStars: 3,
      previousBestStars: 3,
      newBest: false,
      starsGained: 0,
    });
    expect(s.recentSessions.at(-1)).toMatchObject({ stars: 1 }); // la sesión refleja la partida real
  });

  it('repetir la misma partida N veces no suma estrellas dos veces', () => {
    let s = fresh();
    const first = engine.recordGuess(s, 'fruits-guess', guessSummary(3), DAY)!;
    s = first.save;
    expect(first.result.totalStars).toBe(2);
    for (let i = 0; i < 12; i++) {
      const again = engine.recordGuess(s, 'fruits-guess', guessSummary(3), DAY)!;
      expect(again.result).toMatchObject({ totalStars: 2, starsGained: 0, newBest: false });
      s = again.save;
    }
    expect(engine.totalStars(s)).toBe(2);
    expect(s.progress.levels['fruits-guess']).toMatchObject({
      plays: 13,
      completions: 13,
      stars: 2,
    });
    expect(s.stats.roundsPlayed).toBe(13);
  });

  it('mejorar suma solo la diferencia (1 → 3 estrellas = +2)', () => {
    const s = playGuess(fresh(), 'animals-guess', 1);
    expect(engine.totalStars(s)).toBe(1);
    const better = engine.recordGuess(s, 'animals-guess', guessSummary(5), DAY)!;
    expect(better.result).toMatchObject({
      starsGained: 2,
      totalStars: 3,
      newBest: true,
      previousBestStars: 1,
    });
  });

  it('el total es la suma del mejor de cada nivel y nunca supera el máximo', () => {
    let s = fresh();
    expect(engine.maxStars).toBe(LEVEL_IDS.length * 3);
    expect(engine.maxStars).toBe(18);
    s = playGuess(s, 'animals-guess', 5);
    s = playGuess(s, 'fruits-guess', 3);
    s = playMemory(s, 'animals-memory', 0);
    s = playMemory(s, 'fruits-memory', 9);
    expect(engine.totalStars(s)).toBe(3 + 2 + 3 + 1);
    for (let i = 0; i < 6; i++) {
      s = playGuess(s, 'animals-guess', 5);
      s = playMemory(s, 'fruits-memory', 0);
    }
    expect(engine.totalStars(s)).toBeLessThanOrEqual(engine.maxStars);
    expect(engine.totalStars(s)).toBe(3 + 2 + 3 + 3);
  });

  it('también cuenta el mejor resultado numérico (memoria: % de aciertos)', () => {
    let s = playMemory(fresh(), 'animals-memory', 3); // 3 estrellas, 57 %
    expect(s.progress.levels['animals-memory'].bestScore).toBe(57);
    const better = engine.recordMemory(s, 'animals-memory', memorySummary(1), DAY)!;
    s = better.save;
    expect(s.progress.levels['animals-memory'].bestScore).toBe(80);
    expect(better.result.newBest).toBe(true); // mismas estrellas, mejor puntuación
    expect(better.result.starsGained).toBe(0);
    s = playMemory(s, 'animals-memory', 3);
    expect(s.progress.levels['animals-memory'].bestScore).toBe(80);
  });
});

describe('reglas separadas por actividad', () => {
  it('adivina y memoria no tocan los descubrimientos ni el progreso de explora', () => {
    let s = playGuess(fresh(), 'animals-guess', 5);
    s = playMemory(s, 'animals-memory', 0);
    expect(s.progress.discovered).toEqual({ animals: [], fruits: [] });
    expect(s.progress.levels['animals-explore']).toEqual({
      stars: 0,
      bestScore: 0,
      plays: 0,
      completions: 0,
    });
    expect(s.stats.exploreSessions).toBe(0);
  });

  it('explorar no cambia el progreso de adivina ni de memoria', () => {
    let s = fresh();
    for (let i = 0; i < 15; i++)
      s = engine.discover(s, 'animals', `an${String(i).padStart(2, '0')}`, DAY);
    for (const id of ['animals-guess', 'animals-memory', 'fruits-guess', 'fruits-memory'] as const)
      expect(s.progress.levels[id]).toEqual({ stars: 0, bestScore: 0, plays: 0, completions: 0 });
  });
});

describe('seis medallas', () => {
  it('hay exactamente seis, con ids únicos', () => {
    expect(MEDAL_IDS).toHaveLength(6);
    expect(new Set(MEDAL_IDS).size).toBe(6);
    expect(engine.medals(fresh())).toHaveLength(6);
    expect(engine.medals(fresh()).every((m) => !m.earned)).toBe(true);
  });

  it('primer paso: al descubrir cualquier elemento', () => {
    const s = engine.discover(fresh(), 'fruits', 'avocado', DAY);
    expect(ids(s)).toEqual(['first-discovery']);
  });

  it('amigo de los animales / de las frutas: al descubrirlos todos (no antes)', () => {
    let s = fresh();
    for (let i = 0; i < 14; i++)
      s = engine.discover(s, 'animals', `an${String(i).padStart(2, '0')}`, DAY);
    expect(ids(s)).not.toContain('animals-explorer');
    s = engine.discover(s, 'animals', 'an14', DAY);
    expect(ids(s)).toContain('animals-explorer');
    expect(ids(s)).not.toContain('fruits-explorer');
    for (let i = 0; i < 12; i++)
      s = engine.discover(s, 'fruits', `fr${String(i).padStart(2, '0')}`, DAY);
    expect(ids(s)).toContain('fruits-explorer');
  });

  it('oído de oro / ojo de fruta: solo con 5/5 en su mundo (4/5 no basta)', () => {
    expect(ids(playGuess(fresh(), 'animals-guess', 4))).not.toContain('sharp-ears');
    expect(ids(playGuess(fresh(), 'animals-guess', 5))).toContain('sharp-ears');
    expect(ids(playGuess(fresh(), 'animals-guess', 5))).not.toContain('fruit-finder');
    expect(ids(playGuess(fresh(), 'fruits-guess', 5))).toContain('fruit-finder');
    expect(ids(playGuess(fresh(), 'fruits-guess', 4))).not.toContain('fruit-finder');
  });

  it('gran memoria: memoria con 3 estrellas en cualquier mundo (límite 3 fallos con 4 parejas)', () => {
    expect(ids(playMemory(fresh(), 'animals-memory', 3))).toContain('memory-master');
    expect(ids(playMemory(fresh(), 'fruits-memory', 0))).toContain('memory-master');
    expect(ids(playMemory(fresh(), 'animals-memory', 4))).not.toContain('memory-master');
  });

  it('se conceden una sola vez aunque se repita la partida y NUNCA se pierden', () => {
    let s = playGuess(fresh(), 'animals-guess', 5);
    const day1 = s.medals.find((m) => m.id === 'sharp-ears')?.earnedDay;
    const second = engine.recordGuess(s, 'animals-guess', guessSummary(5), '2027-01-02')!;
    expect(second.result.medals).toEqual([]); // no es nueva
    s = second.save;
    expect(s.medals.filter((m) => m.id === 'sharp-ears')).toHaveLength(1);
    expect(s.medals.find((m) => m.id === 'sharp-ears')?.earnedDay).toBe(day1);
    // Una partida mala después no la quita.
    s = playGuess(s, 'animals-guess', 0);
    expect(ids(s)).toContain('sharp-ears');
  });

  it('el resultado lista las medallas ganadas EN esa partida', () => {
    const out = engine.recordGuess(fresh(), 'animals-guess', guessSummary(5), DAY)!;
    expect(out.result.medals).toEqual(['sharp-ears']);
    const next = engine.recordMemory(out.save, 'fruits-memory', memorySummary(0), DAY)!;
    expect(next.result.medals).toEqual(['memory-master']);
  });

  it('las seis juntas se pueden conseguir', () => {
    let s = fresh();
    for (let i = 0; i < 15; i++)
      s = engine.discover(s, 'animals', `an${String(i).padStart(2, '0')}`, DAY);
    for (let i = 0; i < 12; i++)
      s = engine.discover(s, 'fruits', `fr${String(i).padStart(2, '0')}`, DAY);
    s = playGuess(s, 'animals-guess', 5);
    s = playGuess(s, 'fruits-guess', 5);
    s = playMemory(s, 'animals-memory', 0);
    expect([...ids(s)].sort()).toEqual([...MEDAL_IDS].sort());
    expect(engine.medals(s).every((m) => m.earned)).toBe(true);
  });
});

describe('consistencia del progreso (secuencias aleatorias)', () => {
  const GUESS = ['animals-guess', 'fruits-guess'] as const;
  const MEM = ['animals-memory', 'fruits-memory'] as const;
  const EXP = ['animals-explore', 'fruits-explore'] as const;

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('semilla %i: invariantes tras 120 operaciones', (seed) => {
    const rng = createRng(seed);
    const pick = <T>(a: readonly T[]): T => a[Math.floor(rng() * a.length)]!;
    let s = fresh();
    let prev = s;
    for (let step = 0; step < 120; step++) {
      const r = rng();
      if (r < 0.3)
        s = playGuess(
          s,
          pick(GUESS),
          Math.floor(rng() * 6),
          `2026-12-${String((step % 28) + 1).padStart(2, '0')}`,
        );
      else if (r < 0.55) s = playMemory(s, pick(MEM), Math.floor(rng() * 14));
      else if (r < 0.85)
        s = engine.discover(
          s,
          rng() < 0.5 ? 'animals' : 'fruits',
          `it${Math.floor(rng() * 20)}x`,
          DAY,
        );
      else s = engine.finishExplore(s, pick(EXP), DAY)?.save ?? s;

      // El resultado siempre es un guardado válido.
      expect(SaveGameSchema.safeParse(s).success).toBe(true);
      // Mejores resultados y estrellas nunca bajan.
      for (const id of LEVEL_IDS) {
        expect(s.progress.levels[id].stars).toBeGreaterThanOrEqual(prev.progress.levels[id].stars);
        expect(s.progress.levels[id].bestScore).toBeGreaterThanOrEqual(
          prev.progress.levels[id].bestScore,
        );
        expect(s.progress.levels[id].plays).toBeGreaterThanOrEqual(prev.progress.levels[id].plays);
        expect(s.progress.levels[id].stars).toBeLessThanOrEqual(3);
      }
      // Las medallas solo se acumulan.
      for (const m of prev.medals) expect(ids(s)).toContain(m.id);
      expect(new Set(ids(s)).size).toBe(s.medals.length);
      expect(s.recentSessions.length).toBeLessThanOrEqual(30);
      prev = s;
    }
    // Consistencia entre contadores, niveles y sesiones.
    const plays = (xs: readonly (typeof LEVEL_IDS)[number][]) =>
      xs.reduce((n, id) => n + s.progress.levels[id].plays, 0);
    expect(s.stats.roundsPlayed).toBe(plays(GUESS));
    expect(s.stats.memoryGames).toBe(plays(MEM));
    expect(s.stats.exploreSessions).toBe(plays(EXP));
    for (const id of [...GUESS, ...MEM])
      expect(s.progress.levels[id].completions).toBe(s.progress.levels[id].plays);
    expect(engine.totalStars(s)).toBe(
      LEVEL_IDS.reduce((n, id) => n + s.progress.levels[id].stars, 0),
    );
    expect(engine.totalStars(s)).toBeLessThanOrEqual(engine.maxStars);
    expect(new Set(s.progress.discovered.animals).size).toBe(s.progress.discovered.animals.length);
    // La puntuación de cada sesión guardada sigue la regla de su actividad.
    for (const x of s.recentSessions) {
      if (x.kind === 'guess') expect(x.stars).toBe(starsForGuess(x.firstTry, x.total));
      if (x.kind === 'memory') expect(x.stars).toBe(starsForMemory(x.failed, x.pairs));
      if (x.kind === 'explore') expect(x.stars).toBeGreaterThanOrEqual(0);
    }
  });

  it('el guardado de «adivina» es coherente: estrellas del nivel = regla aplicada al mejor resultado', () => {
    const rng = createRng(99);
    let s = fresh();
    for (let i = 0; i < 40; i++) s = playGuess(s, 'animals-guess', Math.floor(rng() * 6));
    const lvl = s.progress.levels['animals-guess'];
    expect(lvl.stars).toBe(starsForGuess(lvl.bestScore, 5));
  });

  it('es inmutable: ninguna operación modifica el guardado de entrada', () => {
    const base = playMemory(playGuess(fresh(), 'animals-guess', 5), 'animals-memory', 2);
    const snapshot = JSON.stringify(base);
    engine.recordGuess(base, 'animals-guess', guessSummary(1), DAY);
    engine.recordMemory(base, 'animals-memory', memorySummary(7), DAY);
    engine.discover(base, 'fruits', 'mango', DAY);
    engine.finishExplore(base, 'animals-explore', DAY);
    expect(JSON.stringify(base)).toBe(snapshot);
  });

  it('un motor con otros totales respeta su catálogo (independiente de la app)', () => {
    const small = new RewardsEngine({ animals: 2, fruits: 2 });
    let s = fresh();
    s = small.discover(s, 'animals', 'dog', DAY);
    s = small.discover(s, 'animals', 'cat', DAY);
    expect(ids(s)).toContain('animals-explorer');
    expect(s.progress.levels['animals-explore'].stars).toBe(3);
    expect(TOTALS.animals).toBe(15);
  });
});
