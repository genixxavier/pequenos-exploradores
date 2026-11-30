import { describe, expect, it } from 'vitest';
import { catalog } from '@content/index';
import { buildAudioManifest } from '@content/index';
import {
  createRng,
  currentQuestion,
  answer,
  generateGuessRound,
  isComplete,
  startSession,
} from '@domain/index';
import { animalItems, audioKeysForActivity, fruitItems } from '@game/activities/content';
import { FRUIT_GLYPH } from '@shared/placeholderArt';

const fruits = fruitItems(catalog);
const animals = animalItems(catalog);

describe('catálogo inicial de 12 frutas', () => {
  it('tiene 12 frutas, con nombre, narración A y arte distinto cada una', () => {
    expect(catalog.fruits).toHaveLength(12);
    expect(catalog.fruitById('avocado')?.name).toBe('Aguacate');
    expect(catalog.fruitById('kiwi')).toBeUndefined(); // sin grabaciones: ya no está
    expect(new Set(fruits.map((f) => f.glyph)).size).toBe(12);
    expect(fruits.map((f) => f.glyph)).not.toContain('❔');
    expect(Object.keys(FRUIT_GLYPH).sort()).toEqual(catalog.fruits.map((f) => f.id).sort());
    for (const f of catalog.fruits) expect(f.assets.narrations.map((n) => n.type)).toEqual(['A']);
  });

  it('las narraciones A siguen el guion «Encuentra el/la …» (sin lenguaje negativo)', () => {
    for (const f of catalog.fruits) {
      const a = f.assets.narrations.find((n) => n.type === 'A')!;
      expect(a.script).toMatch(/^Encuentra (el|la|las|los) /);
      expect(a.script).not.toMatch(/mal|error|incorrecto/i);
    }
    expect(catalog.fruitById('mango')?.assets.narrations[0]?.script).toBe('Encuentra el mango.');
  });
});

describe('adaptadores de contenido (un motor, dos mundos)', () => {
  it('frutas: explora = nombre grabado; adivina = narración A; premio = nombre. Ninguna onomatopeya', () => {
    for (const f of fruits) {
      expect(f.exploreKey).toBe(`fr_${f.id}_name`);
      expect(f.promptKey).toBe(`fr_${f.id}_nA`);
      expect(f.rewardKeys).toEqual([`fr_${f.id}_name`]);
      for (const key of [f.exploreKey, f.promptKey, ...f.rewardKeys]) {
        expect(key).not.toMatch(/onoma|^an_/);
      }
    }
  });

  it('animales: explora y pista = onomatopeya; premio = onomatopeya + nombre', () => {
    for (const a of animals) {
      expect(a.exploreKey).toBe(`an_${a.id}_onoma`);
      expect(a.promptKey).toBe(`an_${a.id}_onoma`);
      expect(a.rewardKeys).toEqual([`an_${a.id}_onoma`, `an_${a.id}_name`]);
    }
  });

  it('todas las claves que usan los motores están declaradas en el manifiesto de audio', () => {
    const declared = new Set(buildAudioManifest(catalog).map((a) => a.key));
    for (const i of [...fruits, ...animals])
      for (const k of [i.exploreKey, i.promptKey, ...i.rewardKeys])
        expect(declared.has(k), k).toBe(true);
  });

  it('las frutas no declaran ningún audio de categoría onomatopeya', () => {
    const fruitAssets = buildAudioManifest(catalog).filter((a) => a.key.startsWith('fr_'));
    expect(fruitAssets).toHaveLength(24);
    expect(fruitAssets.every((a) => a.category === 'narration')).toBe(true);
  });
});

describe('el mismo dominio genera partidas de frutas', () => {
  const candidates = fruits.map((f) => ({ id: f.id, group: f.group }));
  const colorOf = new Map(candidates.map((c) => [c.id, c.group]));

  it('en 200 semillas: 5 preguntas, 3 opciones distintas y de colores distintos, una sola correcta', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const round = generateGuessRound(candidates, createRng(seed));
      expect(round).toHaveLength(5);
      expect(new Set(round.map((q) => q.targetId)).size).toBe(5);
      for (const q of round) {
        expect(q.optionIds).toHaveLength(3);
        expect(new Set(q.optionIds.map((id) => colorOf.get(id))).size).toBe(3);
        expect(q.optionIds.filter((id) => id === q.targetId)).toHaveLength(1);
      }
    }
  });

  it('valida la respuesta y siempre se puede terminar acertando', () => {
    let s = startSession(generateGuessRound(candidates, createRng(9)));
    while (!isComplete(s)) {
      const q = currentQuestion(s)!;
      const wrong = q.optionIds.find((o) => o !== q.targetId)!;
      expect(answer(s, wrong).outcome).toBe('wrong');
      s = answer(s, q.targetId).session;
    }
    expect(isComplete(s)).toBe(true);
  });

  it('posición de la correcta y primera fruta varían entre semillas', () => {
    const firsts = new Set<string>();
    const pos = new Set<number>();
    for (let seed = 1; seed <= 100; seed++) {
      const round = generateGuessRound(candidates, createRng(seed));
      firsts.add(round[0]!.targetId);
      for (const q of round) pos.add(q.optionIds.indexOf(q.targetId));
    }
    expect(firsts.size).toBeGreaterThan(6);
    expect([...pos].sort()).toEqual([0, 1, 2]);
  });
});

describe('precarga por actividad', () => {
  const declared = new Set(buildAudioManifest(catalog).map((a) => a.key));

  it.each(['animals-explore', 'animals-guess', 'animals-memory'])(
    '%s: solo sus grabaciones (30 de animales + voces de apoyo), todas declaradas',
    (activity) => {
      const keys = audioKeysForActivity(catalog, activity);
      expect(keys.filter((k) => k.startsWith('an_'))).toHaveLength(30);
      expect(keys.some((k) => k.startsWith('fr_'))).toBe(false);
      expect(keys.every((k) => declared.has(k))).toBe(true);
    },
  );

  it.each(['fruits-explore', 'fruits-guess', 'fruits-memory'])(
    '%s: solo nombres y «Encuentra…» de frutas (24) + voces de apoyo, sin onomatopeyas',
    (activity) => {
      const keys = audioKeysForActivity(catalog, activity);
      expect(keys.filter((k) => k.startsWith('fr_'))).toHaveLength(24);
      expect(keys.some((k) => k.startsWith('an_'))).toBe(false);
      expect(keys.every((k) => declared.has(k))).toBe(true);
    },
  );

  it('cada actividad precarga su instrucción; «adivina» además el feedback', () => {
    expect(audioKeysForActivity(catalog, 'animals-explore')).toContain('in_animals-explore');
    expect(audioKeysForActivity(catalog, 'fruits-explore')).toContain('in_fruits-explore');
    expect(audioKeysForActivity(catalog, 'animals-memory')).toContain('in_memory');
    expect(audioKeysForActivity(catalog, 'fruits-memory')).toContain('in_memory');
    const guess = audioKeysForActivity(catalog, 'fruits-guess');
    for (const k of ['in_fruits-guess', 'fb_correct', 'fb_retry', 'in_listen-again'])
      expect(guess).toContain(k);
    expect(audioKeysForActivity(catalog, 'fruits-explore')).not.toContain('fb_correct');
  });

  it('es mucho menos que todo el catálogo y no repite claves', () => {
    const keys = audioKeysForActivity(catalog, 'animals-guess');
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBeLessThan(declared.size / 2);
  });
});

describe('rutas de los archivos entregados', () => {
  it('cada clave declarada apunta al MP3 entregado en su carpeta', () => {
    const byKey = new Map(buildAudioManifest(catalog, '/').map((a) => [a.key, a.url]));
    expect(byKey.get('an_cow_onoma')).toBe('/assets/audio/animals/onomatopoeia/cow.mp3');
    expect(byKey.get('fr_grape_name')).toBe('/assets/audio/fruits/grape-name.mp3');
    expect(byKey.get('fr_grape_nA')).toBe('/assets/audio/fruits/find-grape.mp3');
    expect(byKey.get('fb_great-job')).toBe('/assets/audio/feedback/great-job.mp3');
    expect(byKey.get('in_select-world')).toBe('/assets/audio/instructions/select-world.mp3');
    expect(byKey.get('in_memory')).toBe('/assets/audio/instructions/memory.mp3');
  });
});
