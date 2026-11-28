import * as z from 'zod';

/**
 * Esquema CONGELADO de la versión 1 (DATA-MODEL §4.5): cada versión conserva su esquema para
 * validar entradas y fixtures de la migración. No se modifica.
 */
const MAX_RECENT_SESSIONS = 30;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'día AAAA-MM-DD');
const itemId = z.string().regex(/^[a-z][a-z0-9-]{1,23}$/, 'id de elemento');
const count = z.number().int().min(0).max(1_000_000);
const stars = z.number().int().min(0).max(3);

const LEVEL_IDS = ['animals-explore', 'animals-guess', 'fruits-explore', 'fruits-guess'] as const;

const ACHIEVEMENT_IDS = [
  'first-discovery',
  'animals-explorer',
  'fruits-explorer',
  'sharp-ears',
  'fruit-finder',
] as const;

const SettingsSchema = z.strictObject({
  /** Volumen general 0..1. */
  masterVolume: z.number().min(0).max(1).default(0.6),
  animalSounds: z.boolean().default(true),
  narration: z.boolean().default(true),
  music: z.boolean().default(false),
});

const LevelProgressSchema = z.strictObject({
  /** Mejores estrellas obtenidas (0..3). Nunca bajan. */
  stars: stars.default(0),
  /** Mejor resultado: aciertos a la primera (adivina) o elementos descubiertos (explora). */
  bestScore: count.default(0),
  plays: count.default(0),
  completions: count.default(0),
});

const levelsShape = Object.fromEntries(
  LEVEL_IDS.map((id) => [id, LevelProgressSchema.prefault({})]),
) as Record<(typeof LEVEL_IDS)[number], ReturnType<typeof LevelProgressSchema.prefault>>;

const unique = (items: readonly unknown[]) => new Set(items).size === items.length;

const ProgressSchema = z.strictObject({
  /** Elementos descubiertos (tocados en «explora» o identificados en «adivina»). */
  discovered: z
    .strictObject({
      animals: z.array(itemId).max(200).refine(unique, 'ids repetidos').default([]),
      fruits: z.array(itemId).max(200).refine(unique, 'ids repetidos').default([]),
    })
    .prefault({}),
  levels: z.strictObject(levelsShape).prefault({}),
});

const SessionSchema = z.discriminatedUnion('kind', [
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
    kind: z.literal('explore'),
    day,
    activity: z.enum(['animals-explore', 'fruits-explore']),
    stars,
    discovered: count.max(200),
    total: count.max(200),
  }),
]);

const AchievementSchema = z.strictObject({
  id: z.enum(ACHIEVEMENT_IDS),
  earnedDay: day,
});

const StatsSchema = z.strictObject({
  /** Partidas de «adivina» terminadas. */
  roundsPlayed: count.default(0),
  exploreSessions: count.default(0),
  firstTryCorrect: count.default(0),
  wrongAttempts: count.default(0),
});

export const SaveGameV1Schema = z
  .strictObject({
    schemaVersion: z.literal(1),
    appVersion: z.string().min(1).max(32),
    createdDay: day,
    updatedDay: day,
    settings: SettingsSchema.prefault({}),
    progress: ProgressSchema.prefault({}),
    achievements: z
      .array(AchievementSchema)
      .max(ACHIEVEMENT_IDS.length)
      .refine((a) => unique(a.map((x) => x.id)), 'logros repetidos')
      .default([]),
    stats: StatsSchema.prefault({}),
    /** Últimas partidas, de la más antigua a la más reciente; nunca más de 30. */
    recentSessions: z.array(SessionSchema).max(MAX_RECENT_SESSIONS).default([]),
  })
  .readonly();

export type SaveGameV1 = z.infer<typeof SaveGameV1Schema>;
