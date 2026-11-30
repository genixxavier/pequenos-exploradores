/**
 * Qué grabación suena en cada momento. Son los archivos entregados en `feedback/` e
 * `instructions/`. ⚠ Los textos exactos de cada audio no se han podido verificar (solo se conocen
 * los nombres de archivo): el significado asignado a cada uno sale de su nombre y debe confirmarse.
 */
export const FEEDBACK = {
  correct: 'fb_correct',
  retry: 'fb_retry',
  completed: 'fb_completed',
  greatJob: 'fb_great-job',
  excellent: 'fb_excellent',
  amazing: 'fb_amazing',
  congratulations: 'fb_congratulations',
} as const;

export const INSTRUCTION = {
  welcome: 'in_welcome',
  selectWorld: 'in_select-world',
  memory: 'in_memory',
  listenAgain: 'in_listen-again',
  nextLevel: 'in_next-level',
  goodbye: 'in_goodbye',
} as const;

/** Felicitación por estrellas de la partida: 1 → completado, 2 → buen trabajo, 3 → excelente. */
export const STAR_PRAISE_KEY: Readonly<Record<1 | 2 | 3, string>> = {
  1: FEEDBACK.completed,
  2: FEEDBACK.greatJob,
  3: FEEDBACK.excellent,
};

/** Instrucción de bienvenida a cada actividad. */
export function instructionKeyForActivity(activity: string): string {
  if (activity.endsWith('-memory')) return INSTRUCTION.memory;
  return `in_${activity}`; // in_animals-explore, in_fruits-guess…
}

/** Felicitación que corresponde a unas estrellas (0 → ninguna). */
export function praiseKeyForStars(stars: number): string | undefined {
  return stars === 1 || stars === 2 || stars === 3 ? STAR_PRAISE_KEY[stars] : undefined;
}

export interface ResultAudioInput {
  stars: number;
  newBest: boolean;
  previousBestStars: number;
  medals: readonly string[];
}

/**
 * Secuencia de voz de la pantalla de resultados: estrellas → «increíble» si mejoró un mejor
 * resultado anterior → «felicidades» si hay medalla nueva → invitación al siguiente nivel.
 */
export function resultAudioKeys(r: ResultAudioInput): string[] {
  const keys: string[] = [];
  const stars = praiseKeyForStars(r.stars);
  if (stars) keys.push(stars);
  if (r.newBest && r.previousBestStars > 0) keys.push(FEEDBACK.amazing);
  if (r.medals.length > 0) keys.push(FEEDBACK.congratulations);
  keys.push(INSTRUCTION.nextLevel);
  return keys;
}

/** Actividad siguiente del mismo mundo (explora → adivina → memoria); tras memoria, el mapa. */
export function nextActivityPath(activity: string): string {
  const [world, kind] = activity.split('-');
  if (kind === 'explore') return `/play/${world ?? ''}-guess`;
  if (kind === 'guess') return `/play/${world ?? ''}-memory`;
  return '/worlds';
}
