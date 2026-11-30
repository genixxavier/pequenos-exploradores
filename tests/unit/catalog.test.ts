import { describe, expect, it } from 'vitest';
import animalsJson from '@data/es/animals.json';
import fruitsJson from '@data/es/fruits.json';
import rewardsJson from '@data/es/rewards.json';
import {
  audioUrl,
  buildAudioManifest,
  CatalogError,
  catalog,
  parseCatalog,
  recordingScripts,
} from '@content/index';
import { PLACEHOLDER_ANIMALS, PLACEHOLDER_FRUITS } from '@ui/placeholders';

const clone = <T>(v: T): T => structuredClone(v);
const raw = () => ({
  animals: clone(animalsJson) as Record<string, unknown>,
  fruits: clone(fruitsJson) as Record<string, unknown>,
  rewards: clone(rewardsJson) as Record<string, unknown>,
});
type Items = Record<string, unknown>[];
const items = (r: ReturnType<typeof raw>, k: 'animals' | 'fruits') => r[k].items as Items;

describe('catálogo empaquetado', () => {
  it('es válido: 15 animales y 12 frutas, en orden de introducción', () => {
    expect(catalog.animals).toHaveLength(15);
    expect(catalog.fruits).toHaveLength(12);
    expect(catalog.animals.map((a) => a.introOrder)).toEqual(
      Array.from({ length: 15 }, (_, i) => i + 1),
    );
    expect(catalog.animals[0]?.id).toBe('dog');
  });

  it('busca por id', () => {
    expect(catalog.animalById('cow')?.assets.sound).toBe('an_cow_onoma');
    expect(catalog.fruitById('mango')?.name).toBe('Mango');
    expect(catalog.animalById('mango')).toBeUndefined();
  });

  it('cada animal tiene sonido y nombre con la convención de claves; cada fruta, nombre y narración A', () => {
    for (const a of catalog.animals) {
      expect(a.assets.sound).toBe(`an_${a.id}_onoma`);
      expect(a.assets.nameVoice).toBe(`an_${a.id}_name`);
      expect(a.script.sound.length).toBeGreaterThan(0);
    }
    for (const f of catalog.fruits) {
      expect(f.assets.nameVoice).toBe(`fr_${f.id}_name`);
      const types = f.assets.narrations.map((n) => n.type);
      expect(types).toContain('A'); // la B (con pista) es opcional
    }
  });

  it('hay ≥ 3 familias sonoras para distractores del nivel 1', () => {
    expect(new Set(catalog.animals.map((a) => a.soundFamily)).size).toBeGreaterThanOrEqual(3);
  });

  it('las ilustraciones provisionales de las maquetas existen en el catálogo con el mismo nombre', () => {
    for (const p of PLACEHOLDER_ANIMALS) expect(catalog.animalById(p.id)?.name).toBe(p.name);
    for (const p of PLACEHOLDER_FRUITS) expect(catalog.fruitById(p.id)?.name).toBe(p.name);
  });
});

describe('validación con Zod (rechaza datos inválidos)', () => {
  it('acepta los datos originales', () => {
    expect(() => parseCatalog(raw())).not.toThrow();
  });

  it('rechaza ids duplicados', () => {
    const r = raw();
    items(r, 'animals')[1]!.id = 'dog';
    expect(() => parseCatalog(r)).toThrow(CatalogError);
  });

  it('rechaza ids con formato inválido', () => {
    const r = raw();
    items(r, 'animals')[0]!.id = 'Perro Grande';
    expect(() => parseCatalog(r)).toThrow(/id/);
  });

  it('rechaza campos desconocidos (esquema estricto)', () => {
    const r = raw();
    items(r, 'fruits')[0]!.precio = 3;
    expect(() => parseCatalog(r)).toThrow(CatalogError);
  });

  it('rechaza tipos incorrectos y enums desconocidos', () => {
    const a = raw();
    items(a, 'animals')[0]!.introOrder = '1';
    expect(() => parseCatalog(a)).toThrow(CatalogError);
    const b = raw();
    items(b, 'fruits')[0]!.color = 'azul-fluor';
    expect(() => parseCatalog(b)).toThrow(CatalogError);
  });

  it('rechaza introOrder con huecos o repetidos', () => {
    const r = raw();
    items(r, 'animals')[3]!.introOrder = 99;
    expect(() => parseCatalog(r)).toThrow(/introOrder/);
  });

  it('rechaza claves de audio que no siguen la convención (ASSET-MANIFEST §3)', () => {
    const r = raw();
    (items(r, 'animals')[0]!.assets as Record<string, unknown>).sound = 'perro_ladrido';
    expect(() => parseCatalog(r)).toThrow(/an_dog_onoma/);
  });

  it('rechaza una fruta sin narración A (la B es opcional)', () => {
    const r = raw();
    const assets = items(r, 'fruits')[0]!.assets as { narrations: Record<string, unknown>[] };
    assets.narrations = assets.narrations.filter((n) => n.type === 'B');
    assets.narrations.push({ type: 'B', voice: 'fr_apple_nB', script: 'x' });
    expect(() => parseCatalog(r)).toThrow(CatalogError);
  });

  it('rechaza menos de 4 elementos por modo', () => {
    const r = raw();
    r.animals.items = items(r, 'animals').slice(0, 3);
    expect(() => parseCatalog(r)).toThrow(/4 elementos/);
  });

  it('rechaza un catálogo con < 3 familias sonoras', () => {
    const r = raw();
    for (const a of items(r, 'animals')) a.soundFamily = i2(a);
    expect(() => parseCatalog(r)).toThrow(/familias/);
  });

  it('rechaza una versión de esquema desconocida', () => {
    const r = raw();
    r.animals.schemaVersion = 2;
    expect(() => parseCatalog(r)).toThrow(CatalogError);
  });

  it('el error es legible e indica la ruta del problema', () => {
    const r = raw();
    items(r, 'animals')[0]!.name = '';
    try {
      parseCatalog(r);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(CatalogError);
      expect((e as Error).message).toMatch(/Catálogo inválido/);
      expect((e as Error).message).toMatch(/animals/);
    }
  });

  it('no lanza con basura arbitraria: devuelve CatalogError', () => {
    for (const junk of [null, 42, 'x', [], { animals: 1, fruits: 2 }]) {
      expect(() => parseCatalog({ animals: junk, fruits: junk, rewards: junk })).toThrow(
        CatalogError,
      );
    }
  });
});

const i2 = (a: Record<string, unknown>) => (a.soundFamily === 'bark' ? 'bark' : 'low');

describe('manifiesto de audio y guiones', () => {
  const manifest = buildAudioManifest(catalog, '/');

  it('declara 71 MP3 (15×2 animales + 12×2 frutas + 7 de feedback + 10 de instrucciones) con claves únicas', () => {
    expect(manifest).toHaveLength(15 * 2 + 12 * 2 + 7 + 10);
    expect(new Set(manifest.map((m) => m.key)).size).toBe(manifest.length);
  });

  it('las onomatopeyas son del canal de voz y categoría onomatopoeia; el resto, narration', () => {
    const ono = manifest.filter((m) => m.category === 'onomatopoeia');
    expect(ono).toHaveLength(15);
    expect(ono.every((m) => m.channel === 'voice' && m.key.endsWith('_onoma'))).toBe(true);
    expect(manifest.filter((m) => m.category === 'narration')).toHaveLength(56);
  });

  it('todas las URL son MP3 locales (mismo origen), con carpeta por tipo', () => {
    for (const m of manifest) {
      expect(m.url).toMatch(
        /^\/assets\/audio\/(animals(\/onomatopoeia)?|fruits|feedback|instructions)\/[a-z0-9_-]+\.mp3$/i,
      );
      expect(m.url).not.toMatch(/^https?:/);
    }
    expect(manifest.find((m) => m.key === 'an_cow_onoma')?.url).toBe(
      '/assets/audio/animals/onomatopoeia/cow.mp3',
    );
    expect(manifest.find((m) => m.key === 'fr_apple_nA')?.url).toBe(
      '/assets/audio/fruits/find-apple.mp3',
    );
  });

  it('respeta una base de despliegue con o sin barra final', () => {
    expect(audioUrl('an_dog_onoma', '/app')).toBe('/app/assets/audio/animals/onomatopoeia/dog.mp3');
    expect(audioUrl('an_dog_onoma', '/app/')).toBe(
      '/app/assets/audio/animals/onomatopoeia/dog.mp3',
    );
  });

  it('cada clave tiene su guion de grabación', () => {
    const scripts = recordingScripts(catalog);
    for (const m of manifest) expect(scripts.get(m.key), m.key).toBeTruthy();
    expect(scripts.get('an_cow_onoma')).toBe('¡Muuu!');
  });
});
