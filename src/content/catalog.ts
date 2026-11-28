import * as z from 'zod';
import type { AudioAsset } from '@shared/audio';
import { CatalogSchema, type Animal, type Fruit, type RewardsFile } from './schema';

export class CatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogError';
  }
}

export interface Catalog {
  animals: readonly Animal[];
  fruits: readonly Fruit[];
  animalById: (id: string) => Animal | undefined;
  fruitById: (id: string) => Fruit | undefined;
  /** Medallas (nombre visible) y felicitaciones grabadas. */
  medals: RewardsFile['medals'];
  praise: RewardsFile['praise'];
}

/** Valida los datos crudos y construye el catálogo inmutable. Lanza `CatalogError` si no son válidos. */
export function parseCatalog(raw: {
  animals: unknown;
  fruits: unknown;
  rewards: unknown;
}): Catalog {
  const result = CatalogSchema.safeParse(raw);
  if (!result.success)
    throw new CatalogError(`Catálogo inválido:\n${z.prettifyError(result.error)}`);

  const animals = Object.freeze(
    [...result.data.animals.items].sort((a, b) => a.introOrder - b.introOrder),
  );
  const fruits = Object.freeze(
    [...result.data.fruits.items].sort((a, b) => a.introOrder - b.introOrder),
  );
  const animalMap = new Map(animals.map((a) => [a.id, a]));
  const fruitMap = new Map(fruits.map((f) => [f.id, f]));
  return {
    animals,
    fruits,
    animalById: (id) => animalMap.get(id),
    fruitById: (id) => fruitMap.get(id),
    medals: result.data.rewards.medals,
    praise: result.data.rewards.praise,
  };
}

/**
 * URL de un MP3 a partir de su clave. Las onomatopeyas de animales son los archivos entregados
 * por animal: `animals/onomatopoeia/<id>.mp3` (la clave sigue siendo `an_<id>_onoma`).
 */
export function audioUrl(key: string, baseUrl: string): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const onoma = /^an_(.+)_onoma$/.exec(key);
  if (onoma?.[1]) return `${base}assets/audio/animals/onomatopoeia/${onoma[1]}.mp3`;
  const folder = key.startsWith('an_') ? 'animals' : key.startsWith('vo_') ? 'voice' : 'fruits';
  return `${base}assets/audio/${folder}/${key}.mp3`;
}

/** Recursos de audio que declara el catálogo (para `AudioManager.register`). */
export function buildAudioManifest(catalog: Catalog, baseUrl = '/'): AudioAsset[] {
  const assets: AudioAsset[] = [];
  for (const a of catalog.animals) {
    assets.push({
      key: a.assets.sound,
      url: audioUrl(a.assets.sound, baseUrl),
      channel: 'voice',
      category: 'onomatopoeia',
    });
    assets.push({
      key: a.assets.nameVoice,
      url: audioUrl(a.assets.nameVoice, baseUrl),
      channel: 'voice',
      category: 'narration',
    });
  }
  for (const f of catalog.fruits) {
    assets.push({
      key: f.assets.nameVoice,
      url: audioUrl(f.assets.nameVoice, baseUrl),
      channel: 'voice',
      category: 'narration',
    });
    for (const n of f.assets.narrations) {
      assets.push({
        key: n.voice,
        url: audioUrl(n.voice, baseUrl),
        channel: 'voice',
        category: 'narration',
      });
    }
  }
  for (const p of catalog.praise) {
    assets.push({
      key: p.key,
      url: audioUrl(p.key, baseUrl),
      channel: 'voice',
      category: 'narration',
    });
  }
  return assets;
}

/** Guion de cada grabación (qué debe decir el archivo), indexado por clave. */
export function recordingScripts(catalog: Catalog): Map<string, string> {
  const scripts = new Map<string, string>();
  for (const a of catalog.animals) {
    scripts.set(a.assets.sound, a.script.sound);
    scripts.set(a.assets.nameVoice, a.script.name);
  }
  for (const f of catalog.fruits) {
    scripts.set(f.assets.nameVoice, f.script.name);
    for (const n of f.assets.narrations) scripts.set(n.voice, n.script);
  }
  for (const p of catalog.praise) scripts.set(p.key, p.script);
  return scripts;
}
