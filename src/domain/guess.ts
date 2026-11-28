import { shuffle, type Rng } from './rng';

/** Lo mínimo que el dominio necesita saber de un elemento (animal o fruta). */
export interface GuessCandidate {
  id: string;
  /** Grupo de «parecido»: sonido (animales) o color (frutas). Las opciones de una pregunta son de grupos distintos. */
  group: string;
}

export interface GuessQuestion {
  targetId: string;
  /** Opciones en el orden en que se muestran (incluye la correcta, en posición aleatoria). */
  optionIds: readonly string[];
}

export interface GuessConfig {
  questions: number;
  options: number;
}

export const DEFAULT_GUESS_CONFIG: GuessConfig = { questions: 5, options: 3 };

/**
 * Genera una partida: preguntas con objetivos distintos entre sí y en orden aleatorio, y por
 * pregunta `options` elementos distintos de grupos distintos (una única respuesta
 * correcta posible: ningún distractor se parece al objetivo).
 */
export function generateGuessRound(
  candidates: readonly GuessCandidate[],
  rng: Rng,
  config: GuessConfig = DEFAULT_GUESS_CONFIG,
): GuessQuestion[] {
  const { questions, options } = config;
  const ids = new Set(candidates.map((c) => c.id));
  if (ids.size !== candidates.length) throw new Error('Candidatos con id duplicado');
  if (candidates.length < questions)
    throw new Error(`Se necesitan ${questions} elementos y hay ${candidates.length}`);
  if (new Set(candidates.map((c) => c.group)).size < options)
    throw new Error(`Se necesitan al menos ${options} grupos distintos`);

  const targets = shuffle(candidates, rng).slice(0, questions);
  return targets.map((target) => {
    const distractors: GuessCandidate[] = [];
    const families = new Set([target.group]);
    for (const c of shuffle(candidates, rng)) {
      if (distractors.length === options - 1) break;
      if (c.id === target.id || families.has(c.group)) continue;
      families.add(c.group);
      distractors.push(c);
    }
    return {
      targetId: target.id,
      optionIds: shuffle([target, ...distractors], rng).map((c) => c.id),
    };
  });
}

export interface QuestionRecord {
  targetId: string;
  /** Opciones incorrectas pulsadas, en orden y sin repetir. */
  wrongIds: readonly string[];
  solved: boolean;
  /** Acierto al primer intento: resuelta sin ningún intento incorrecto previo. */
  firstTry: boolean;
}

export interface GuessSession {
  questions: readonly GuessQuestion[];
  /** Pregunta actual (== questions.length cuando la partida terminó). */
  index: number;
  records: readonly QuestionRecord[];
}

export interface GuessSummary {
  total: number;
  solved: number;
  firstTryCorrect: number;
  wrongAttempts: number;
  completed: boolean;
  questions: readonly QuestionRecord[];
}

export type AnswerOutcome = 'correct' | 'wrong' | 'ignored';

export interface AnswerResult {
  session: GuessSession;
  outcome: AnswerOutcome;
  /** Solo si `outcome === 'correct'`: se resolvió sin fallos previos. */
  firstTry: boolean;
  wrongAttempts: number;
}

export function startSession(questions: readonly GuessQuestion[]): GuessSession {
  return {
    questions,
    index: 0,
    records: questions.map((q) => ({
      targetId: q.targetId,
      wrongIds: [],
      solved: false,
      firstTry: false,
    })),
  };
}

export const isComplete = (s: GuessSession): boolean => s.index >= s.questions.length;

export const currentQuestion = (s: GuessSession): GuessQuestion | undefined => s.questions[s.index];

/**
 * Registra una respuesta. Una opción incorrecta repetida o desconocida se ignora (no cuenta
 * dos veces); responder tras terminar también. Nunca hay penalización: un fallo solo se anota.
 */
export function answer(session: GuessSession, optionId: string): AnswerResult {
  const question = currentQuestion(session);
  const record = session.records[session.index];
  const ignored: AnswerResult = { session, outcome: 'ignored', firstTry: false, wrongAttempts: 0 };
  if (!question || !record || !question.optionIds.includes(optionId)) return ignored;
  if (record.wrongIds.includes(optionId)) return ignored;

  const replace = (next: QuestionRecord): GuessSession['records'] =>
    session.records.map((r, i) => (i === session.index ? next : r));

  if (optionId === question.targetId) {
    const firstTry = record.wrongIds.length === 0;
    return {
      session: {
        ...session,
        index: session.index + 1,
        records: replace({ ...record, solved: true, firstTry }),
      },
      outcome: 'correct',
      firstTry,
      wrongAttempts: record.wrongIds.length,
    };
  }
  const wrongIds = [...record.wrongIds, optionId];
  return {
    session: { ...session, records: replace({ ...record, wrongIds }) },
    outcome: 'wrong',
    firstTry: false,
    wrongAttempts: wrongIds.length,
  };
}

export function summarize(session: GuessSession): GuessSummary {
  return {
    total: session.questions.length,
    solved: session.records.filter((r) => r.solved).length,
    firstTryCorrect: session.records.filter((r) => r.firstTry).length,
    wrongAttempts: session.records.reduce((n, r) => n + r.wrongIds.length, 0),
    completed: isComplete(session),
    questions: session.records,
  };
}
