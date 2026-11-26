// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deepColor, onColor, palette, tint, TOUCH } from '@shared/tokens';

const css = readFileSync(resolve(process.cwd(), 'src/styles/index.css'), 'utf8');

const cssVar = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!m?.[1]) throw new Error(`Falta --${name} en index.css`);
  return m[1].trim();
};

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};

export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
};

describe('tokens de diseño: tokens.ts ⇄ @theme', () => {
  it.each(Object.entries(palette))('palette.%s coincide', (key, hex) => {
    expect(cssVar(`color-${key}`).toLowerCase()).toBe(hex.toLowerCase());
  });
  it.each(Object.entries(onColor))('onColor.%s coincide', (key, hex) => {
    expect(cssVar(`color-on-${key}`).toLowerCase()).toBe(hex.toLowerCase());
  });
  it.each(Object.entries(deepColor))('deepColor.%s coincide', (key, hex) => {
    expect(cssVar(`color-deep-${key}`).toLowerCase()).toBe(hex.toLowerCase());
  });
  it.each([
    ['mint', 'mint'],
    ['cream', 'cream'],
    ['lavender', 'lavender'],
    ['skyTint', 'sky-tint'],
    ['peach', 'peach'],
  ] as const)('tint.%s coincide', (key, cssName) => {
    expect(cssVar(`color-${cssName}`).toLowerCase()).toBe(tint[key].toLowerCase());
  });
});

describe('contraste WCAG 2.2 AA (≥ 4.5:1)', () => {
  const pairs: [string, string, string][] = [
    ['on-nature', 'nature', 'texto sobre botón verde'],
    ['on-joy', 'joy', 'texto sobre botón amarillo'],
    ['on-sound', 'sound', 'texto sobre botón azul'],
    ['on-fruit', 'fruit', 'texto sobre botón naranja'],
    ['on-reward', 'reward', 'texto sobre botón violeta'],
    ['on-blush', 'blush', 'texto del botón suave'],
    ['deep-nature', 'mint', 'título sobre menta'],
    ['deep-nature', 'sky-tint', 'título sobre tinte azul'],
    ['deep-joy', 'cream', 'título sobre crema'],
    ['deep-sound', 'sky-tint', 'título azul sobre su tinte'],
    ['deep-fruit', 'peach', 'título naranja sobre su tinte'],
    ['deep-fruit', 'cream', 'título naranja sobre crema'],
    ['deep-reward', 'lavender', 'título sobre lavanda'],
    ['ink', 'mint', 'tinta sobre menta'],
  ];

  it.each(pairs)('%s sobre %s (%s)', (fg, bg) => {
    expect(contrast(cssVar(`color-${fg}`), cssVar(`color-${bg}`))).toBeGreaterThanOrEqual(4.5);
  });

  it('texto blanco sobre nature/sound NO cumple 3:1 (por eso se usa on-*)', () => {
    expect(contrast('#ffffff', palette.nature)).toBeLessThan(3);
    expect(contrast('#ffffff', palette.sound)).toBeLessThan(3);
  });

  it('deep-nature sobre blanco (tarjetas) cumple', () => {
    expect(contrast(deepColor.nature, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('tamaños táctiles lógicos', () => {
  it('spacing-touch y touch-lg ≥ mínimo del proyecto (96 px)', () => {
    expect(parseInt(cssVar('spacing-touch'))).toBeGreaterThanOrEqual(TOUCH.min);
    expect(parseInt(cssVar('spacing-touch-lg'))).toBeGreaterThanOrEqual(TOUCH.min);
  });
  it('la separación entre objetivos es ≥ 24 px', () => {
    expect(parseInt(cssVar('spacing-gap'))).toBeGreaterThanOrEqual(24);
  });
});
