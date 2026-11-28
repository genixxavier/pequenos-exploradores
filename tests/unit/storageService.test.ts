import { describe, expect, it } from 'vitest';
import { SaveGameSchema, createDefaultSave, type GameSave } from '@domain/index';
import { STORAGE_KEYS, STORAGE_PREFIX, StorageService, fnv1a } from '@infra/storage';
import { FakeKeyValueStore } from '../helpers/fakeKeyValueStore';
import { playGuess, playMemory } from '../helpers/saves';
import v1 from '../fixtures/saves/v1.json';
import v2 from '../fixtures/saves/v2.json';

const DAY = '2026-11-27';
const make = (store: FakeKeyValueStore | null) =>
  new StorageService({ store, today: () => DAY, appVersion: '0.1.0' });
const played = (): GameSave => playGuess(createDefaultSave(DAY, '0.1.0'), 'animals-guess', 4);

const envelopeOf = (data: unknown, v = 2) =>
  JSON.stringify({ v, savedAt: DAY, hash: fnv1a(JSON.stringify(data)), data });

describe('StorageService: carga', () => {
  it('sin nada guardado crea el guardado por defecto y NO escribe todavía', () => {
    const store = new FakeKeyValueStore();
    const r = make(store).load();
    expect(r.status).toBe('new');
    expect(r.mode).toBe('persistent');
    expect(r.save).toEqual(createDefaultSave(DAY, '0.1.0'));
    expect(store.keys()).toEqual([]);
  });

  it('guarda y vuelve a cargar exactamente lo mismo («recargar»)', () => {
    const store = new FakeKeyValueStore();
    const original = played();
    expect(make(store).save(original)).toBe('saved');
    const reloaded = make(store).load(); // servicio nuevo = página recargada
    expect(reloaded.status).toBe('loaded');
    expect(reloaded.save).toEqual(original);
  });

  it('carga el guardado de ejemplo v2 desde un sobre válido', () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.save, envelopeOf(v2));
    const r = make(store).load();
    expect(r.status).toBe('loaded');
    expect(r.save.progress.levels['animals-memory'].stars).toBe(3);
    expect(r.save.medals.map((m) => m.id)).toContain('memory-master');
  });

  it('un guardado v1 se MIGRA a v2 al cargar, sin perder progreso ni medallas', () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.save, envelopeOf(v1, 1));
    const r = make(store).load();
    expect(r.status).toBe('migrated');
    expect(r.save.schemaVersion).toBe(2);
    expect(r.save.progress.levels['animals-guess']).toMatchObject({ stars: 3, bestScore: 5 });
    expect(r.save.progress.discovered.animals).toEqual(['dog', 'cow']);
    expect(r.save.medals.map((m) => m.id)).toEqual(['first-discovery', 'sharp-ears']);
    expect(r.save.settings.narration).toBe(false);
    expect(r.save.progress.levels['fruits-memory'].plays).toBe(0);
  });

  it('el hash de un v1 se valida ANTES de migrar: un v1 manipulado no se acepta', () => {
    const store = new FakeKeyValueStore();
    const env = JSON.parse(envelopeOf(v1, 1)) as { data: { stats: { roundsPlayed: number } } };
    env.data.stats.roundsPlayed = 77;
    store.data.set(STORAGE_KEYS.save, JSON.stringify(env));
    expect(make(store).load().status).toBe('reset-after-corruption');
  });

  it('JSON corrupto sin copia: arranca limpio y aísla el dato en la clave «corrupt»', () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.save, '{"v":1,"data":{ truncado');
    const r = make(store).load();
    expect(r.status).toBe('reset-after-corruption');
    expect(r.save).toEqual(createDefaultSave(DAY, '0.1.0'));
    expect(store.data.get(STORAGE_KEYS.corrupt)).toBe('{"v":1,"data":{ truncado');
  });

  it('JSON corrupto con copia válida: recupera el backup', () => {
    const store = new FakeKeyValueStore();
    const svc = make(store);
    const first = played();
    svc.save(first); // guardado 1
    svc.save({ ...first, updatedDay: '2026-11-28' }); // el 1 pasa a backup
    store.data.set(STORAGE_KEYS.save, 'basura');
    const r = make(store).load();
    expect(r.status).toBe('recovered-from-backup');
    expect(r.save).toEqual(first);
    expect(store.data.get(STORAGE_KEYS.corrupt)).toBe('basura');
  });

  it('el hash detecta ediciones o truncados aunque el JSON sea válido', () => {
    const store = new FakeKeyValueStore();
    make(store).save(played());
    const env = JSON.parse(store.data.get(STORAGE_KEYS.save) ?? '') as {
      data: { stats: { roundsPlayed: number } };
    };
    env.data.stats.roundsPlayed = 999;
    store.data.set(STORAGE_KEYS.save, JSON.stringify(env));
    expect(make(store).load().status).toBe('reset-after-corruption');
  });

  it('datos con hash correcto pero que no cumplen el esquema se rechazan', () => {
    const store = new FakeKeyValueStore();
    const bad = { ...createDefaultSave(DAY, '0.1.0'), nombre: 'Ana' };
    store.data.set(STORAGE_KEYS.save, envelopeOf(bad));
    expect(make(store).load().status).toBe('reset-after-corruption');
  });

  it('si solo existe el backup (se perdió la clave principal) lo recupera', () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.backup, envelopeOf(v2));
    const r = make(store).load();
    expect(r.status).toBe('recovered-from-backup');
    expect(r.save.stats.roundsPlayed).toBe(2);
    expect(r.save.stats.memoryGames).toBe(2);
  });

  it('versión futura: solo lectura, no se sobrescribe y se avisa', () => {
    const store = new FakeKeyValueStore();
    const future = envelopeOf({ cosa: 'de la v9' }, 9);
    store.data.set(STORAGE_KEYS.save, future);
    const svc = make(store);
    const r = svc.load();
    expect(r.status).toBe('read-only-future');
    expect(r.mode).toBe('read-only');
    expect(svc.save(played())).toBe('read-only');
    expect(store.data.get(STORAGE_KEYS.save)).toBe(future);
    expect(store.data.has(STORAGE_KEYS.corrupt)).toBe(false);
  });

  it('un guardado anterior sin migración disponible no se pierde en silencio: se aísla', () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.save, envelopeOf({ viejo: true }, 1)); // v1 con forma inválida
    const r = make(store).load();
    expect(r.status).toBe('reset-after-corruption');
    expect(store.data.get(STORAGE_KEYS.corrupt)).toContain('viejo');
  });
});

describe('StorageService: errores de almacenamiento (nunca lanza)', () => {
  it('sin localStorage disponible: modo memoria y guardado por defecto', () => {
    const svc = make(null);
    const r = svc.load();
    expect(r).toMatchObject({ status: 'unavailable', mode: 'memory' });
    expect(svc.save(played())).toBe('memory');
  });

  it('localStorage que lanza al leer (SecurityError): modo memoria', () => {
    const store = new FakeKeyValueStore();
    store.failReads = true;
    const svc = make(store);
    expect(svc.load()).toMatchObject({ status: 'unavailable', mode: 'memory' });
    expect(svc.mode).toBe('memory');
  });

  it('QuotaExceededError al escribir: devuelve «memory», conserva el último guardado y se recupera después', () => {
    const store = new FakeKeyValueStore();
    const svc = make(store);
    const first = played();
    expect(svc.save(first)).toBe('saved');
    const stored = store.data.get(STORAGE_KEYS.save);

    store.failWrites = true;
    expect(svc.save({ ...first, updatedDay: '2026-12-01' })).toBe('memory');
    expect(svc.mode).toBe('memory');
    expect(store.data.get(STORAGE_KEYS.save)).toBe(stored);

    store.failWrites = false;
    expect(svc.save({ ...first, updatedDay: '2026-12-02' })).toBe('saved');
    expect(svc.mode).toBe('persistent');
  });

  it('un estado inválido NO se escribe y se conserva el último bueno', () => {
    const store = new FakeKeyValueStore();
    const svc = make(store);
    svc.save(played());
    const stored = store.data.get(STORAGE_KEYS.save);
    const bad = { ...played(), settings: { ...played().settings, masterVolume: 7 } };
    expect(svc.save(bad)).toBe('invalid');
    expect(store.data.get(STORAGE_KEYS.save)).toBe(stored);
  });

  it('un fallo al aislar el dato corrupto tampoco lanza', () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.save, 'basura');
    store.failWrites = true;
    expect(() => make(store).load()).not.toThrow();
  });
});

describe('StorageService: escritura', () => {
  it('rota la copia: el guardado anterior válido pasa a backup', () => {
    const store = new FakeKeyValueStore();
    const svc = make(store);
    const a = played();
    svc.save(a);
    expect(store.data.has(STORAGE_KEYS.backup)).toBe(false);
    svc.save({ ...a, updatedDay: '2026-12-05' });
    const backup = JSON.parse(store.data.get(STORAGE_KEYS.backup) ?? '') as { data: GameSave };
    expect(backup.data.updatedDay).toBe(a.updatedDay);
  });

  it('no usa un guardado corrupto como backup', () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.save, 'basura');
    make(store).save(played());
    expect(store.data.has(STORAGE_KEYS.backup)).toBe(false);
  });

  it('solo escribe claves con el prefijo de la app y la clave principal es «pequenos-exploradores:save»', () => {
    const store = new FakeKeyValueStore();
    const svc = make(store);
    svc.save(played());
    svc.save({ ...played(), updatedDay: '2026-12-02' });
    expect(STORAGE_KEYS.save).toBe('pequenos-exploradores:save');
    expect(store.keys().every((k) => k.startsWith(STORAGE_PREFIX))).toBe(true);
  });

  it('el sobre lleva versión, día (sin hora), hash y el GameSave validable; pesa < 20 KB', () => {
    const store = new FakeKeyValueStore();
    let s = played();
    for (let i = 0; i < 40; i++) s = playGuess(s, 'fruits-guess', i % 6);
    s = playMemory(s, 'animals-memory', 1);
    make(store).save(s);
    const raw = store.data.get(STORAGE_KEYS.save) ?? '';
    const env = JSON.parse(raw) as { v: number; savedAt: string; hash: string; data: unknown };
    expect(env.v).toBe(2);
    expect(env.savedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(env.hash).toBe(fnv1a(JSON.stringify(env.data)));
    expect(SaveGameSchema.safeParse(env.data).success).toBe(true);
    expect(raw.length).toBeLessThan(20_000);
  });

  it('no guarda datos personales, medios ni estados de animación', () => {
    const store = new FakeKeyValueStore();
    make(store).save(played());
    const all = [...store.data.values()].join('\n');
    expect(all).not.toMatch(
      /nombre|name|email|correo|edad|age|foto|photo|ubicaci|location|deviceId|uuid/i,
    );
    expect(all).not.toMatch(/mp3|blob:|data:|base64|\.png|tween|animation|angle/i);
    expect(all).not.toMatch(/\d{2}:\d{2}:\d{2}|T\d{2}/); // sin horas: solo días
  });
});

describe('StorageService: reinicio y borrado', () => {
  it('replace reescribe y elimina backup y datos aislados (el progreso borrado no reaparece)', () => {
    const store = new FakeKeyValueStore();
    const svc = make(store);
    svc.save(played());
    svc.save({ ...played(), updatedDay: '2026-12-02' });
    store.data.set(STORAGE_KEYS.corrupt, 'viejo');
    expect(store.data.has(STORAGE_KEYS.backup)).toBe(true);

    expect(svc.replace(createDefaultSave(DAY, '0.1.0'))).toBe('saved');
    expect(store.data.has(STORAGE_KEYS.backup)).toBe(false);
    expect(store.data.has(STORAGE_KEYS.corrupt)).toBe(false);
    expect(make(store).load().save.stats.roundsPlayed).toBe(0);
  });

  it('clearAll elimina todas las claves de la app y no toca las ajenas', () => {
    const store = new FakeKeyValueStore();
    store.data.set('otra-app:cosa', '1');
    const svc = make(store);
    svc.save(played());
    svc.save({ ...played(), updatedDay: '2026-12-02' });
    svc.clearAll();
    expect(store.keys()).toEqual(['otra-app:cosa']);
  });

  it('puede reiniciar incluso estando en solo lectura (decisión explícita del adulto)', () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.save, envelopeOf({ x: 1 }, 9));
    const svc = make(store);
    svc.load();
    expect(svc.replace(createDefaultSave(DAY, '0.1.0'))).toBe('saved');
    expect(svc.mode).toBe('persistent');
  });
});

describe('fnv1a', () => {
  it('es determinista y cambia con cualquier byte', () => {
    expect(fnv1a('abc')).toBe(fnv1a('abc'));
    expect(fnv1a('abc')).not.toBe(fnv1a('abd'));
    expect(fnv1a('')).toMatch(/^fnv1a:[0-9a-f]{8}$/);
  });
});
