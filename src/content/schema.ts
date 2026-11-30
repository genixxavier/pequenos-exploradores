import * as z from 'zod';
import { MEDAL_IDS } from '@domain/save/schema';

/**
 * Esquemas del catálogo de contenido (DATA-MODEL §2). Todo JSON se valida en la frontera:
 * en el arranque de la app, en `pnpm validate:content` y en las pruebas.
 */

const id = z.string().regex(/^[a-z][a-z0-9-]{1,23}$/, 'id: minúsculas, dígitos o guiones (2–24)');
const text = z.string().trim().min(1);
const introOrder = z.number().int().min(1);

export const SOUND_FAMILIES = [
  'bark',
  'high',
  'low',
  'quack',
  'bleat',
  'grunt',
  'neigh',
  'crow',
  'bray',
  'croak',
  'roar',
  'buzz',
  'cluck',
  'howl',
  'chirp',
] as const;
export const HABITATS = ['farm', 'jungle', 'forest', 'sea'] as const;
export const FRUIT_COLORS = ['red', 'yellow', 'orange', 'green', 'purple', 'brown'] as const;
export const FRUIT_SHAPES = [
  'round',
  'long',
  'heart',
  'cluster',
  'halfmoon',
  'pear',
  'oval',
  'pair',
] as const;

export const AnimalSchema = z.strictObject({
  id,
  kind: z.literal('animal'),
  name: text,
  soundFamily: z.enum(SOUND_FAMILIES),
  habitat: z.enum(HABITATS),
  introOrder,
  assets: z.strictObject({
    image: text,
    /** Onomatopeya grabada, p. ej. `an_cow_onoma`. */
    sound: text,
    /** Nombre hablado, p. ej. `an_cow_name`. */
    nameVoice: text,
  }),
  /** Texto que debe decir la grabación (guion para el locutor; no se muestra al niño). */
  script: z.strictObject({ sound: text, name: text }),
});

export const NarrationSchema = z.strictObject({
  type: z.enum(['A', 'B', 'C']),
  voice: text,
  script: text,
});

export const FruitSchema = z.strictObject({
  id,
  kind: z.literal('fruit'),
  name: text,
  color: z.enum(FRUIT_COLORS),
  shape: z.enum(FRUIT_SHAPES),
  introOrder,
  assets: z.strictObject({
    image: text,
    nameVoice: text,
    /** La narración A («Encuentra el …») es obligatoria; la B (con pista) es opcional. */
    narrations: z.array(NarrationSchema).min(1),
  }),
  script: z.strictObject({ name: text }),
});

const fileOf = <T extends z.ZodType>(item: T) =>
  z.strictObject({
    schemaVersion: z.literal(1),
    locale: z.literal('es'),
    items: z.array(item).min(4, 'se necesitan al menos 4 elementos (conjunto inicial)'),
  });

const medalId = z.enum(MEDAL_IDS);

/** Medallas (nombre visible), feedback e instrucciones grabadas (carpetas feedback/ e instructions/). */
export const RewardsFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  locale: z.literal('es'),
  medals: z.array(z.strictObject({ id: medalId, name: text.max(40), description: text.max(120) })),
  feedback: z.array(
    z.strictObject({ key: z.string().regex(/^fb_[a-z-]+$/, 'clave fb_<nombre>'), script: text }),
  ),
  instructions: z.array(
    z.strictObject({ key: z.string().regex(/^in_[a-z-]+$/, 'clave in_<nombre>'), script: text }),
  ),
});

export const AnimalsFileSchema = fileOf(AnimalSchema);
export const FruitsFileSchema = fileOf(FruitSchema);

export type RewardsFile = z.infer<typeof RewardsFileSchema>;
export type Animal = z.infer<typeof AnimalSchema>;
export type Fruit = z.infer<typeof FruitSchema>;
export type Narration = z.infer<typeof NarrationSchema>;

interface Keyed {
  id: string;
  introOrder: number;
}

function checkSet(items: readonly Keyed[], label: string, ctx: z.core.$RefinementCtx): void {
  const ids = new Set<string>();
  items.forEach((item, i) => {
    if (ids.has(item.id)) {
      ctx.addIssue({
        code: 'custom',
        message: `${label}: id duplicado «${item.id}»`,
        path: [i, 'id'],
        input: item.id,
      });
    }
    ids.add(item.id);
  });
  const orders = items.map((it) => it.introOrder).sort((a, b) => a - b);
  orders.forEach((order, i) => {
    if (order !== i + 1) {
      ctx.addIssue({
        code: 'custom',
        message: `${label}: introOrder debe ser 1..${items.length} sin huecos ni repetidos`,
        input: orders,
      });
    }
  });
}

/** Convención de claves de audio (ASSET-MANIFEST §3). */
const animalKeys = (a: Animal) => ({ sound: `an_${a.id}_onoma`, nameVoice: `an_${a.id}_name` });

export const CatalogSchema = z
  .strictObject({
    animals: AnimalsFileSchema,
    fruits: FruitsFileSchema,
    rewards: RewardsFileSchema,
  })
  .superRefine((cat, ctx) => {
    checkSet(cat.animals.items, 'animales', ctx);
    checkSet(cat.fruits.items, 'frutas', ctx);

    const audioKeys = new Set<string>();
    const addKey = (key: string, path: (string | number)[]) => {
      if (audioKeys.has(key)) {
        ctx.addIssue({
          code: 'custom',
          message: `clave de audio duplicada «${key}»`,
          path,
          input: key,
        });
      }
      audioKeys.add(key);
    };

    cat.animals.items.forEach((a, i) => {
      const expected = animalKeys(a);
      if (a.assets.sound !== expected.sound) {
        ctx.addIssue({
          code: 'custom',
          message: `assets.sound debe ser «${expected.sound}»`,
          path: ['animals', 'items', i, 'assets', 'sound'],
          input: a.assets.sound,
        });
      }
      if (a.assets.nameVoice !== expected.nameVoice) {
        ctx.addIssue({
          code: 'custom',
          message: `assets.nameVoice debe ser «${expected.nameVoice}»`,
          path: ['animals', 'items', i, 'assets', 'nameVoice'],
          input: a.assets.nameVoice,
        });
      }
      addKey(a.assets.sound, ['animals', 'items', i, 'assets', 'sound']);
      addKey(a.assets.nameVoice, ['animals', 'items', i, 'assets', 'nameVoice']);
    });

    cat.fruits.items.forEach((f, i) => {
      const base = ['fruits', 'items', i, 'assets'] as const;
      if (f.assets.nameVoice !== `fr_${f.id}_name`) {
        ctx.addIssue({
          code: 'custom',
          message: `assets.nameVoice debe ser «fr_${f.id}_name»`,
          path: [...base, 'nameVoice'],
          input: f.assets.nameVoice,
        });
      }
      addKey(f.assets.nameVoice, [...base, 'nameVoice']);
      const types = new Set(f.assets.narrations.map((n) => n.type));
      if (!types.has('A')) {
        ctx.addIssue({
          code: 'custom',
          message: 'cada fruta necesita al menos la narración A',
          path: [...base, 'narrations'],
          input: [...types],
        });
      }
      f.assets.narrations.forEach((n, j) => {
        if (n.voice !== `fr_${f.id}_n${n.type}`) {
          ctx.addIssue({
            code: 'custom',
            message: `voice debe ser «fr_${f.id}_n${n.type}»`,
            path: [...base, 'narrations', j, 'voice'],
            input: n.voice,
          });
        }
        addKey(n.voice, [...base, 'narrations', j, 'voice']);
      });
    });

    // Exactamente las seis medallas, una vez cada una, y felicitaciones sin claves repetidas.
    const medalIds = cat.rewards.medals.map((m) => m.id);
    if (new Set(medalIds).size !== MEDAL_IDS.length || medalIds.length !== MEDAL_IDS.length) {
      ctx.addIssue({
        code: 'custom',
        message: `rewards.medals debe definir exactamente las ${MEDAL_IDS.length} medallas, una vez cada una`,
        path: ['rewards', 'medals'],
        input: medalIds,
      });
    }
    for (const group of ['feedback', 'instructions'] as const)
      cat.rewards[group].forEach((p, i) => {
        addKey(p.key, ['rewards', group, i, 'key']);
      });

    // Distractores suficientes para el nivel 1 de animales: ≥ 3 familias sonoras distintas.
    if (new Set(cat.animals.items.map((a) => a.soundFamily)).size < 3) {
      ctx.addIssue({
        code: 'custom',
        message: 'se necesitan ≥ 3 familias sonoras distintas',
        path: ['animals'],
        input: null,
      });
    }
  });

export type CatalogData = z.infer<typeof CatalogSchema>;
