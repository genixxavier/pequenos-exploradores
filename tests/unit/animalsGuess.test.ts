import { describe, expect, it } from 'vitest';
import {
  answer,
  createRng,
  currentQuestion,
  generateGuessRound,
  isComplete,
  shuffle,
  startSession,
  summarize,
  type GuessCandidate,
  type GuessQuestion,
} from '@domain/index';
import { catalog } from '@content/index';

const animals: GuessCandidate[] = catalog.animals.map((a) => ({
  id: a.id,
  soundFamily: a.soundFamily,
}));
const familyOf = new Map(animals.map((a) => [a.id, a.soundFamily]));

describe('rng', () => {
  it('es determinista por semilla y queda en [0, 1)', () => {
    const a = createRng(7);
    const b = createRng(7);
    const seq = Array.from({ length: 50 }, () => a());
    expect(seq).toEqual(Array.from({ length: 50 }, () => b()));
    expect(seq.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(createRng(8)()).not.toBe(createRng(7)());
  });

  it('shuffle no muta la entrada y conserva los elementos', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input, createRng(3));
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(input);
  });
});

describe('generateGuessRound', () => {
  const seeds = Array.from({ length: 200 }, (_, i) => i + 1);

  it('crea 5 preguntas con 3 opciones cada una', () => {
    const round = generateGuessRound(animals, createRng(1));
    expect(round).toHaveLength(5);
    for (const q of round) expect(q.optionIds).toHaveLength(3);
  });

  it('invariantes en 200 semillas: opciones distintas, una sola correcta, familias sonoras distintas, objetivos únicos', () => {
    for (const seed of seeds) {
      const round = generateGuessRound(animals, createRng(seed));
      expect(new Set(round.map((q) => q.targetId)).size).toBe(5);
      for (const q of round) {
        expect(new Set(q.optionIds).size).toBe(3);
        expect(q.optionIds.filter((id) => id === q.targetId)).toHaveLength(1);
        const families = q.optionIds.map((id) => familyOf.get(id));
        expect(new Set(families).size).toBe(3);
      }
    }
  });

  it('aleatoriza el orden de las preguntas y la posición de la respuesta correcta', () => {
    const firstTargets = new Set<string>();
    const positions = new Set<number>();
    for (const seed of seeds) {
      const round = generateGuessRound(animals, createRng(seed));
      const first = round[0];
      if (!first) continue;
      firstTargets.add(first.targetId);
      for (const q of round) positions.add(q.optionIds.indexOf(q.targetId));
    }
    expect(firstTargets.size).toBeGreaterThan(8);
    expect([...positions].sort()).toEqual([0, 1, 2]);
  });

  it('con semillas distintas la partida cambia; con la misma es reproducible', () => {
    expect(generateGuessRound(animals, createRng(1))).toEqual(
      generateGuessRound(animals, createRng(1)),
    );
    expect(generateGuessRound(animals, createRng(1))).not.toEqual(
      generateGuessRound(animals, createRng(2)),
    );
  });

  it('con Math.random también cumple las invariantes', () => {
    for (let i = 0; i < 50; i++) {
      for (const q of generateGuessRound(animals, Math.random))
        expect(new Set(q.optionIds).size).toBe(3);
    }
  });

  it('falla de forma explícita si no hay animales o familias suficientes', () => {
    expect(() => generateGuessRound(animals.slice(0, 4), createRng(1))).toThrow(/Se necesitan 5/);
    const sameFamily = animals.slice(0, 6).map((a) => ({ ...a, soundFamily: 'x' }));
    expect(() => generateGuessRound(sameFamily, createRng(1))).toThrow(/familias/);
    expect(() => generateGuessRound([...animals, animals[0]!], createRng(1))).toThrow(/duplicado/);
  });
});

const questions: GuessQuestion[] = [
  { targetId: 'cow', optionIds: ['dog', 'cow', 'duck'] },
  { targetId: 'pig', optionIds: ['pig', 'cat', 'sheep'] },
];

describe('sesión de «adivina»', () => {
  it('acierto al primer intento: avanza y lo registra', () => {
    const r = answer(startSession(questions), 'cow');
    expect(r.outcome).toBe('correct');
    expect(r.firstTry).toBe(true);
    expect(r.session.index).toBe(1);
    expect(r.session.records[0]).toMatchObject({ solved: true, firstTry: true, wrongIds: [] });
  });

  it('un fallo no avanza, se registra y el posterior acierto ya no es «a la primera»', () => {
    const w = answer(startSession(questions), 'dog');
    expect(w.outcome).toBe('wrong');
    expect(w.wrongAttempts).toBe(1);
    expect(w.session.index).toBe(0);
    const c = answer(w.session, 'cow');
    expect(c.outcome).toBe('correct');
    expect(c.firstTry).toBe(false);
    expect(c.wrongAttempts).toBe(1);
    expect(c.session.records[0]).toMatchObject({
      solved: true,
      firstTry: false,
      wrongIds: ['dog'],
    });
  });

  it('una opción incorrecta repetida no cuenta dos veces', () => {
    const w1 = answer(startSession(questions), 'dog');
    const w2 = answer(w1.session, 'dog');
    expect(w2.outcome).toBe('ignored');
    expect(w2.session).toBe(w1.session);
    expect(summarize(w2.session).wrongAttempts).toBe(1);
  });

  it('ignora opciones desconocidas y respuestas tras terminar', () => {
    const s = startSession(questions);
    expect(answer(s, 'lion').outcome).toBe('ignored');
    const done = answer(answer(s, 'cow').session, 'pig').session;
    expect(isComplete(done)).toBe(true);
    expect(currentQuestion(done)).toBeUndefined();
    expect(answer(done, 'cow').outcome).toBe('ignored');
  });

  it('es inmutable', () => {
    const s = startSession(questions);
    const snapshot = JSON.stringify(s);
    answer(s, 'dog');
    answer(s, 'cow');
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('el resumen registra aciertos a la primera, intentos incorrectos y finalización', () => {
    let s = startSession(questions);
    expect(summarize(s)).toMatchObject({ total: 2, solved: 0, completed: false });
    s = answer(answer(s, 'dog').session, 'duck').session; // 2 fallos
    s = answer(s, 'cow').session; // acierto con ayuda
    s = answer(s, 'pig').session; // acierto a la primera
    expect(summarize(s)).toMatchObject({
      total: 2,
      solved: 2,
      firstTryCorrect: 1,
      wrongAttempts: 2,
      completed: true,
    });
  });

  it('siempre se puede terminar acertando: nunca se agotan las opciones correctas', () => {
    for (let seed = 1; seed <= 50; seed++) {
      let s = startSession(generateGuessRound(animals, createRng(seed)));
      while (!isComplete(s)) {
        const q = currentQuestion(s)!;
        for (const id of q.optionIds.filter((o) => o !== q.targetId)) s = answer(s, id).session;
        s = answer(s, q.targetId).session;
      }
      expect(summarize(s).solved).toBe(5);
    }
  });
});
