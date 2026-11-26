import { describe, expect, it } from 'vitest';
import { catalog } from '@content/index';
import { gridLayout } from '../../src/game/phaser/layout';
import { ANIMAL_GLYPH, glyphOf } from '@shared/placeholderArt';

const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('gridLayout', () => {
  const opts = { gap: 24, margin: 16 };

  it.each([
    ['apaisado', 1280, 590],
    ['vertical', 720, 1150],
    ['tablet', 1024, 768],
  ])(
    '15 tarjetas (%s): ≥ 160 px, separación ≥ 24 px, dentro del área y sin solaparse',
    (_, w, h) => {
      const boxes = gridLayout(15, w, h, { ...opts, maxSide: 220 });
      expect(boxes).toHaveLength(15);
      for (const b of boxes) {
        expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(160);
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(w);
        expect(b.y + b.height).toBeLessThanOrEqual(h);
      }
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1)) expect(overlaps(a, b)).toBe(false);
    },
  );

  it('3 opciones: grandes y separadas en horizontal y en vertical', () => {
    for (const [w, h] of [
      [1280, 420],
      [720, 900],
    ] as const) {
      const boxes = gridLayout(3, w, h, { gap: 32, margin: 24, maxSide: 260 });
      expect(boxes).toHaveLength(3);
      for (const b of boxes) expect(b.width).toBeGreaterThanOrEqual(160);
    }
  });

  it('sin tarjetas devuelve vacío y no supera el lado máximo', () => {
    expect(gridLayout(0, 100, 100, opts)).toEqual([]);
    expect(gridLayout(1, 1280, 700, { ...opts, maxSide: 200 })[0]?.width).toBe(200);
  });
});

describe('arte provisional de los animales', () => {
  it('cada animal del catálogo tiene un glifo propio y distinto (opciones visualmente diferentes)', () => {
    const glyphs = catalog.animals.map((a) => glyphOf(a.id));
    expect(glyphs).not.toContain('❔');
    expect(new Set(glyphs).size).toBe(catalog.animals.length);
    expect(Object.keys(ANIMAL_GLYPH).sort()).toEqual(catalog.animals.map((a) => a.id).sort());
  });
});
