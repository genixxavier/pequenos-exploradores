import * as z from 'zod';

/**
 * Modelo canónico `GameSave` (DATA-MODEL §3). Única fuente de forma de los datos guardados:
 * los tipos se derivan de aquí. Sin datos personales; fechas truncadas a día.
 */
export const SAVE_SCHEMA_VERSION = 2;
export const MAX_RECENT_SESSIONS = 30;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'día AAAA-MM-DD');
const itemId = z.string().regex(/^[a-z][a-z0-9-]{1,23}$/, 'id de elemento');
const count = z.number().int().min(0).max(1_000_000);
const stars = z.number().int().min(0).max(3);

export const LEVEL_IDS = [
  'animals-explore',
  'animals-guess',
  'animals-memory',
  'fruits-explore',
  'fruits-guess',
  'fruits-memory',
] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

/** Las seis medallas (RewardsEngine decide cuándo se ganan). */
export const MEDAL_IDS = [
  'first-discovery',
  'animals-explorer',
  'fruits-explorer',
  'sharp-ears',
  'fruit-finder',
  'memory-master',
] as const;
export type MedalId = (typeof MEDAL_IDS)[number];

export const SettingsSchema = z.strictObject({
  /** Volumen general 0..1. */
  masterVolume: z.number().min(0).max(1).default(0.6),
  animalSounds: z.boolean().default(true),
  narration: z.boolean().default(true),
  music: z.boolean().default(false),
});

export const LevelProgressSchema = z.strictObject({
  /** Mejores estrellas obtenidas (0..3). Nunca bajan. */
  stars: stars.default(0),
  /**
   * Mejor resultado (nunca baja): aciertos a la primera (adivina), elementos descubiertos
   * (explora) o porcentaje de aciertos en las comparaciones, 0..100 (memoria).
   */
  bestScore: count.default(0),
  plays: count.default(0),
  completions: count.default(0),
});

const levelsShape = Object.fromEntries(
  LEVEL_IDS.map((id) => [id, LevelProgressSchema.prefault({})]),
) as Record<LevelId, ReturnType<typeof LevelProgressSchema.prefault>>;

const unique = (items: readonly unknown[]) => new Set(items).size === items.length;

export const ProgressSchema = z.strictObject({
  /** Elementos descubiertos (tocados en «explora» o identificados en «adivina»). */
  discovered: z
    .strictObject({
      animals: z.array(itemId).max(200).refine(unique, 'ids repetidos').default([]),
      fruits: z.array(itemId).max(200).refine(unique, 'ids repetidos').default([]),
    })
    .prefault({}),
  levels: z.strictObject(levelsShape).prefault({}),
});

export const SessionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('guess'),
    day,
    activity: z.enum(['animals-guess', 'fruits-guess']),
    stars,
    firstTry: count.max(100),
    wrong: count,
    total: count.max(100),
  }),
  z.strictObject({
    kind: z.literal('memory'),
    day,
    activity: z.enum(['animals-memory', 'fruits-memory']),
    stars,
    pairs: count.max(50),
    /** Comparaciones fallidas. */
    failed: count,
  }),
  z.strictObject({
    kind: z.literal('explore'),
    day,
    activity: z.enum(['animals-explore', 'fruits-explore']),
    stars,
    discovered: count.max(200),
    total: count.max(200),
  }),
]);

export const MedalSchema = z.strictObject({
  id: z.enum(MEDAL_IDS),
  earnedDay: day,
});

export const StatsSchema = z.strictObject({
  /** Partidas de «adivina» terminadas. */
  roundsPlayed: count.default(0),
  exploreSessions: count.default(0),
  firstTryCorrect: count.default(0),
  wrongAttempts: count.default(0),
  /** Partidas de memoria terminadas y comparaciones fallidas acumuladas. */
  memoryGames: count.default(0),
  memoryMistakes: count.default(0),
});

export const SaveGameSchema = z
  .strictObject({
    schemaVersion: z.literal(SAVE_SCHEMA_VERSION),
    appVersion: z.string().min(1).max(32),
    createdDay: day,
    updatedDay: day,
    settings: SettingsSchema.prefault({}),
    progress: ProgressSchema.prefault({}),
    medals: z
      .array(MedalSchema)
      .max(MEDAL_IDS.length)
      .refine((a) => unique(a.map((x) => x.id)), 'medallas repetidas')
      .default([]),
    stats: StatsSchema.prefault({}),
    /** Últimas partidas, de la más antigua a la más reciente; nunca más de 30. */
    recentSessions: z.array(SessionSchema).max(MAX_RECENT_SESSIONS).default([]),
  })
  .readonly();

export type GameSave = z.infer<typeof SaveGameSchema>;
export type Settings = z.infer<typeof SettingsSchema>;
export type Session = z.infer<typeof SessionSchema>;
export type LevelProgress = z.infer<typeof LevelProgressSchema>;

/** Sobre que se escribe en `localStorage` (DATA-MODEL §4.2). */
export const EnvelopeSchema = z.strictObject({
  v: z.number().int().min(1),
  savedAt: day,
  hash: z.string().min(1),
  data: z.unknown(),
});
export type Envelope = z.infer<typeof EnvelopeSchema>;
