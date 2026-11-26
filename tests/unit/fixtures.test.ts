// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildAudioManifest, catalog } from '@content/index';

const root = process.cwd();
const dir = resolve(root, 'tests/fixtures/audio');
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as {
  fixtureOnly: boolean;
  notice: string;
  longSound: { file: string; durationMs: number };
  items: { key: string; file: string; freqHz: number; durationMs: number }[];
};

const walk = (d: string): string[] =>
  !existsSync(d)
    ? []
    : readdirSync(d).flatMap((n) =>
        statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)],
      );

describe('fixtures de audio (solo pruebas)', () => {
  it('están marcados como fixture en el manifiesto, el nombre y el README', () => {
    expect(manifest.fixtureOnly).toBe(true);
    expect(manifest.notice).toMatch(/SOLO PARA PRUEBAS/);
    expect(readFileSync(join(dir, 'README.md'), 'utf8')).toMatch(/SOLO PARA PRUEBAS/);
    for (const item of manifest.items) expect(item.file.startsWith('FIXTURE_ONLY_')).toBe(true);
    expect(manifest.longSound.file.startsWith('FIXTURE_ONLY_')).toBe(true);
    expect(existsSync(join(dir, manifest.longSound.file))).toBe(true);
  });

  it('cada fixture es un MP3 real (cabecera ID3 o sincronía de trama) y no está vacío', () => {
    for (const item of manifest.items) {
      const bytes = readFileSync(join(dir, item.file));
      expect(bytes.length, item.file).toBeGreaterThan(1000);
      const isId3 = bytes.subarray(0, 3).toString('latin1') === 'ID3';
      const isFrame = bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0;
      expect(isId3 || isFrame, item.file).toBe(true);
    }
  });

  it('cada fixture corresponde a una clave del catálogo y tiene una huella única', () => {
    const keys = new Set(buildAudioManifest(catalog).map((a) => a.key));
    for (const item of manifest.items) expect(keys.has(item.key), item.key).toBe(true);
    const prints = manifest.items.map((i) => `${i.freqHz}/${i.durationMs}`);
    expect(new Set(prints).size).toBe(prints.length);
    // Dos fixtures cualesquiera deben distinguirse por duración (≥ 120 ms) o por frecuencia (≥ 16 %).
    const { items } = manifest;
    for (const [i, a] of items.entries())
      for (const b of items.slice(i + 1)) {
        const dur = Math.abs(a.durationMs - b.durationMs) >= 120;
        const freq = Math.max(a.freqHz, b.freqHz) / Math.min(a.freqHz, b.freqHz) >= 1.16;
        expect(dur || freq, `${a.key} vs ${b.key}`).toBe(true);
      }
  });

  it('cubre las onomatopeyas y nombres de todos los animales y los elementos de las maquetas', () => {
    const have = new Set(manifest.items.map((i) => i.key));
    for (const a of catalog.animals) expect(have.has(a.assets.sound), a.id).toBe(true);
    for (const id of ['apple', 'banana', 'mango', 'pineapple', 'watermelon', 'orange']) {
      expect(have.has(`fr_${id}_name`), id).toBe(true);
    }
    expect(have.has('fr_apple_nA')).toBe(true);
  });

  it('NUNCA están en public/ ni se importan desde el código de la aplicación', () => {
    expect(walk(resolve(root, 'public')).filter((f) => /fixture/i.test(f))).toEqual([]);
    for (const file of walk(resolve(root, 'src'))) {
      if (!/\.(ts|tsx|css|json)$/.test(file)) continue;
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/tests\/fixtures|FIXTURE_ONLY/);
    }
  });
});

/** Quita comentarios: se prohíbe el uso, no mencionarlo en la documentación. */
const stripComments = (code: string): string =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('el audio es siempre un archivo grabado (sin síntesis ni voz del navegador)', () => {
  const files = walk(resolve(root, 'src')).filter((f) => /\.(ts|tsx)$/.test(f));
  const forbidden = [
    /speechSynthesis/,
    /SpeechSynthesisUtterance/,
    /createOscillator\s*\(/,
    /new\s+OscillatorNode/,
    /\bOscillatorNode\b/,
  ];

  it.each(forbidden.map((r) => [r.source, r] as const))('el código fuente no usa %s', (_, re) => {
    for (const file of files)
      expect(stripComments(readFileSync(file, 'utf8')), file).not.toMatch(re);
  });
});
