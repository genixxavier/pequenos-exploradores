import { describe, expect, it } from 'vitest';
import {
  MAX_RECENT_SESSIONS,
  MEDAL_IDS,
  MIGRATIONS,
  SAVE_SCHEMA_VERSION,
  SaveGameSchema,
  SaveGameV1Schema,
  createDefaultSave,
  migrate,
  pruneUnknown,
  updateSettings,
  type Migration,
} from '@domain/index';
import { DAY, engine, fresh, playGuess } from '../helpers/saves';
import v1 from '../fixtures/saves/v1.json';
import v1Old from '../fixtures/saves/v1-old-rules.json';
import v2 from '../fixtures/saves/v2.json';

describe('esquema GameSave v2', () => {
  it('el guardado por defecto es válido y usa los valores por defecto del modelo', () => {
    const s = fresh();
    expect(SaveGameSchema.safeParse(s).success).toBe(true);
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(SAVE_SCHEMA_VERSION).toBe(2);
    expect(s.settings).toEqual({
      masterVolume: 0.6,
      animalSounds: true,
      narration: true,
      music: false,
    });
    expect(s.progress.discovered).toEqual({ animals: [], fruits: [] });
    expect(Object.keys(s.progress.levels)).toEqual([
      'animals-explore',
      'animals-guess',
      'animals-memory',
      'fruits-explore',
      'fruits-guess',
      'fruits-memory',
    ]);
    expect(s.medals).toEqual([]);
    expect(s.recentSessions).toEqual([]);
    expect(s.stats).toEqual({
      roundsPlayed: 0,
      exploreSessions: 0,
      firstTryCorrect: 0,
      wrongAttempts: 0,
      memoryGames: 0,
      memoryMistakes: 0,
    });
  });

  it('rellena con valores por defecto lo que falta', () => {
    const s = SaveGameSchema.parse({
      schemaVersion: 2,
      appVersion: '0.1.0',
      createdDay: DAY,
      updatedDay: DAY,
      settings: { music: true },
    });
    expect(s.settings).toEqual({
      masterVolume: 0.6,
      animalSounds: true,
      narration: true,
      music: true,
    });
    expect(s.progress.levels['animals-memory'].stars).toBe(0);
  });

  it('acepta el guardado de ejemplo v2 y define exactamente seis medallas', () => {
    expect(SaveGameSchema.safeParse(v2).success).toBe(true);
    expect(MEDAL_IDS).toHaveLength(6);
  });

  it('rechaza campos desconocidos (p. ej. datos personales), tipos erróneos y fechas con hora', () => {
    const base = fresh();
    const bad = [
      { ...base, name: 'Ana' },
      { ...base, email: 'a@b.c' },
      { ...base, achievements: [] }, // nombre de la v1
      { ...base, settings: { ...base.settings, masterVolume: 2 } },
      { ...base, settings: { ...base.settings, masterVolume: Number.NaN } },
      { ...base, schemaVersion: 1 },
      { ...base, schemaVersion: 3 },
      { ...base, updatedDay: '2026-11-27T10:15:00Z' },
      {
        ...base,
        progress: { ...base.progress, discovered: { animals: ['dog', 'dog'], fruits: [] } },
      },
      { ...base, medals: [{ id: 'inventada', earnedDay: DAY }] },
      {
        ...base,
        medals: [
          { id: 'sharp-ears', earnedDay: DAY },
          { id: 'sharp-ears', earnedDay: DAY },
        ],
      },
      { ...base, stats: { ...base.stats, roundsPlayed: -1 } },
      { ...base, stats: { ...base.stats, memoryGames: 1.5 } },
      {
        ...base,
        progress: {
          ...base.progress,
          levels: {
            ...base.progress.levels,
            'animals-memory': { stars: 4, bestScore: 0, plays: 0, completions: 0 },
          },
        },
      },
      {
        ...base,
        recentSessions: Array.from({ length: MAX_RECENT_SESSIONS + 1 }, () => v2.recentSessions[0]),
      },
    ];
    for (const b of bad)
      expect(SaveGameSchema.safeParse(b).success, JSON.stringify(b).slice(0, 90)).toBe(false);
  });

  it('el modelo no contiene campos de medios ni de animación', () => {
    const text = JSON.stringify(fresh()) + JSON.stringify(v2);
    expect(text).not.toMatch(/mp3|blob:|data:|base64|\.png|animation|tween|angle|scale/i);
  });
});

describe('ajustes y limpieza', () => {
  it('actualiza ajustes y acota el volumen a 0..1 (NaN → valor por defecto)', () => {
    const s = fresh();
    expect(updateSettings(s, { masterVolume: 5 }, DAY).settings.masterVolume).toBe(1);
    expect(updateSettings(s, { masterVolume: -3 }, DAY).settings.masterVolume).toBe(0);
    expect(updateSettings(s, { masterVolume: Number.NaN }, DAY).settings.masterVolume).toBe(0.6);
    expect(updateSettings(s, { music: true }, '2026-12-01')).toMatchObject({
      updatedDay: '2026-12-01',
      settings: { music: true },
    });
  });

  it('pruneUnknown quita ids que ya no existen en el catálogo', () => {
    const s = engine.discover(
      engine.discover(fresh(), 'animals', 'dog', DAY),
      'animals',
      'dragon',
      DAY,
    );
    const known = { animals: new Set(['dog']), fruits: new Set<string>() };
    expect(pruneUnknown(s, known).progress.discovered.animals).toEqual(['dog']);
    const clean = engine.discover(fresh(), 'animals', 'dog', DAY);
    expect(pruneUnknown(clean, known)).toBe(clean);
  });
});

describe('migraciones', () => {
  const to3: Migration = { from: 2, migrate: (d) => ({ ...(d as object), migratedTo: 3 }) };
  const to4: Migration = { from: 3, migrate: (d) => ({ ...(d as object), migratedTo: 4 }) };

  it('el registro real contiene v1 → v2 y el fixture v1 es un v1 válido (y no un v2)', () => {
    expect(MIGRATIONS.map((m) => m.from)).toEqual([1]);
    expect(SaveGameV1Schema.safeParse(v1).success).toBe(true);
    expect(SaveGameV1Schema.safeParse(v1Old).success).toBe(true);
    expect(SaveGameSchema.safeParse(v1).success).toBe(false);
  });

  it('sin pasos pendientes devuelve los datos tal cual', () => {
    expect(migrate(v2, SAVE_SCHEMA_VERSION)).toEqual({ ok: true, data: v2, steps: 0 });
  });

  it('v1 → v2: cambia el nombre de logros, añade memoria y conserva TODO el progreso', () => {
    const r = migrate(v1, 1);
    expect(r).toMatchObject({ ok: true, steps: 1 });
    const parsed = SaveGameSchema.safeParse(r.ok ? r.data : null);
    expect(parsed.success).toBe(true);
    const s = parsed.success ? parsed.data : fresh();
    expect(s.schemaVersion).toBe(2);
    expect(s.medals.map((m) => m.id)).toEqual(['first-discovery', 'sharp-ears']);
    expect(s.progress.discovered).toEqual(v1.progress.discovered);
    expect(s.settings).toEqual(v1.settings);
    expect(s.stats).toMatchObject({ ...v1.stats, memoryGames: 0, memoryMistakes: 0 });
    expect(s.progress.levels['animals-memory']).toEqual({
      stars: 0,
      bestScore: 0,
      plays: 0,
      completions: 0,
    });
    expect(s.progress.levels['animals-explore']).toEqual(v1.progress.levels['animals-explore']);
    expect(s.createdDay).toBe(v1.createdDay);
    expect(s.recentSessions).toHaveLength(1);
  });

  it('v1 → v2: las estrellas de «adivina» se recalculan con la regla nueva sin tocar el mejor resultado', () => {
    const r = migrate(v1Old, 1);
    const s = SaveGameSchema.parse(r.ok ? r.data : null);
    // 4/5 a la primera daba 3 estrellas con la regla antigua; ahora son 2 (3 estrellas = 5/5).
    expect(s.progress.levels['animals-guess']).toEqual({
      stars: 2,
      bestScore: 4,
      plays: 3,
      completions: 3,
    });
    expect(s.progress.levels['fruits-guess']).toMatchObject({ stars: 1, bestScore: 2 });
    expect(s.progress.levels['fruits-explore']).toMatchObject({ stars: 1, bestScore: 5 }); // explora no cambia
    expect(s.recentSessions.map((x) => x.stars)).toEqual([2, 1, 1]);
    expect(s.medals).toEqual([{ id: 'first-discovery', earnedDay: '2026-11-20' }]);
  });

  it('es pura (no muta la entrada) y idempotente al validar tras migrar', () => {
    const input = structuredClone(v1Old);
    const r = migrate(input, 1);
    expect(input).toEqual(v1Old);
    const once = SaveGameSchema.parse(r.ok ? r.data : null);
    expect(SaveGameSchema.parse(once)).toEqual(once);
  });

  it('un v1 con la forma inválida o sin campos no lanza: da error al validar o datos por defecto', () => {
    for (const junk of [null, 42, 'x', [], {}]) {
      const r = migrate(junk, 1);
      expect(r.ok).toBe(true);
      expect(SaveGameSchema.safeParse(r.ok ? r.data : null).success).toBe(false);
    }
  });

  it('encadena v2 → v3 → v4 en orden sin mutar la entrada', () => {
    const input = structuredClone(v2);
    const r = migrate(input, 2, [to4, to3], 4);
    expect(r).toMatchObject({ ok: true, steps: 2 });
    expect(r.ok && (r.data as { migratedTo: number }).migratedTo).toBe(4);
    expect(input).toEqual(v2);
  });

  it('falta un paso o una migración lanza → resultado de error, nunca excepción', () => {
    expect(migrate(v2, 2, [to4], 4)).toEqual({ ok: false, reason: 'missing-migration', at: 2 });
    const boom: Migration = {
      from: 2,
      migrate: () => {
        throw new Error('x');
      },
    };
    expect(migrate(v2, 2, [boom], 3)).toEqual({ ok: false, reason: 'failed', at: 2 });
  });
});

describe('sesiones recientes', () => {
  it('nunca superan 30 y el guardado resultante siempre valida', () => {
    let s = createDefaultSave(DAY, '0.1.0');
    for (let i = 0; i < 45; i++) s = playGuess(s, 'animals-guess', i % 6);
    expect(s.recentSessions).toHaveLength(MAX_RECENT_SESSIONS);
    expect(SaveGameSchema.safeParse(s).success).toBe(true);
  });
});
