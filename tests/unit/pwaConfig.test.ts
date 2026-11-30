// @vitest-environment node
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildMediaManifest } from '../../build/mediaManifest';
import { pwaManifest } from '../../build/pwaManifest';
import { isSafeToUpdate } from '../../src/state/offlineStore';

const root = process.cwd();

/** Ancho y alto de un PNG leyendo su cabecera IHDR. */
const pngSize = (file: string): { w: number; h: number } => {
  const b = readFileSync(file);
  expect(b.subarray(1, 4).toString('latin1')).toBe('PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

describe('Web App Manifest', () => {
  it('cumple los requisitos de instalación (nombre, inicio, ámbito, modo, colores, idioma)', () => {
    expect(pwaManifest).toMatchObject({
      name: 'Pequeños Exploradores',
      lang: 'es',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'any', // nunca se obliga a girar el dispositivo
    });
    expect(pwaManifest.short_name).toBeTruthy();
    expect(pwaManifest.theme_color).toMatch(/^#[0-9A-F]{6}$/i);
    expect(pwaManifest.background_color).toMatch(/^#[0-9A-F]{6}$/i);
    expect((pwaManifest.short_name ?? '').length).toBeLessThanOrEqual(12);
  });

  it('tiene iconos 192 y 512 y uno maskable; los archivos existen con su tamaño real', () => {
    const icons = pwaManifest.icons ?? [];
    const sizes = icons.map((i) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(icons.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of icons) {
      const [w, h] = (icon.sizes ?? '0x0').split('x').map(Number);
      const file = resolve(root, 'public', icon.src.replace(/^\//, ''));
      expect(pngSize(file), icon.src).toEqual({ w, h });
      expect(icon.type).toBe('image/png');
    }
    expect(pngSize(resolve(root, 'public/icons/apple-touch-icon.png'))).toEqual({ w: 180, h: 180 });
  });

  it('index.html enlaza favicon, icono de Apple y color de tema, sin recursos externos', () => {
    const html = readFileSync(resolve(root, 'index.html'), 'utf8');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('rel="icon"');
    expect(html).toContain('name="theme-color"');
    expect(html).not.toMatch(/https?:\/\//);
  });
});

describe('manifiesto de medios (qué hace falta para jugar sin conexión)', () => {
  it('lista los MP3 reales de public/ con tamaño y huella, ordenados, sin fixtures', () => {
    const m = buildMediaManifest(resolve(root, 'public'));
    expect(m.files.length).toBeGreaterThanOrEqual(56);
    expect(m.files.every((f) => f.url.startsWith('assets/audio/') && f.url.endsWith('.mp3'))).toBe(
      true,
    );
    expect(m.files.every((f) => f.size > 0 && /^[0-9a-f]{12}$/.test(f.rev))).toBe(true);
    expect(m.files.map((f) => f.url)).toEqual(
      [...m.files.map((f) => f.url)].sort((a, b) => a.localeCompare(b)),
    );
    expect(m.files.some((f) => /fixture/i.test(f.url))).toBe(false);
    for (const f of m.files)
      expect(statSync(resolve(root, 'public', f.url)).size, f.url).toBe(f.size);
  });

  it('incluye animales, frutas, instrucciones y feedback', () => {
    const urls = buildMediaManifest(resolve(root, 'public')).files.map((f) => f.url);
    for (const dir of ['animals/onomatopoeia/', 'fruits/', 'instructions/', 'feedback/'])
      expect(
        urls.some((u) => u.includes(`/audio/${dir}`)),
        dir,
      ).toBe(true);
  });

  it('la versión cambia si cambia un archivo, su nombre o se añade otro (y no si nada cambia)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pe-media-'));
    const audio = join(dir, 'assets/audio/animals');
    mkdirSync(audio, { recursive: true });
    writeFileSync(join(audio, 'a.mp3'), Buffer.from('uno'));
    const v0 = buildMediaManifest(dir).version;
    expect(buildMediaManifest(dir).version).toBe(v0);
    writeFileSync(join(audio, 'a.mp3'), Buffer.from('uno!')); // mismo nombre, otro contenido
    const v1 = buildMediaManifest(dir).version;
    expect(v1).not.toBe(v0);
    writeFileSync(join(audio, 'b.mp3'), Buffer.from('dos'));
    expect(buildMediaManifest(dir).version).not.toBe(v1);
    writeFileSync(join(audio, 'FIXTURE_ONLY_x.mp3'), Buffer.from('prueba'));
    expect(buildMediaManifest(dir).files.map((f) => f.url)).toEqual([
      'assets/audio/animals/a.mp3',
      'assets/audio/animals/b.mp3',
    ]);
    expect(readdirSync(audio)).toHaveLength(3);
  });
});

describe('Service Worker (src/sw.ts)', () => {
  const sw = readFileSync(resolve(root, 'src/sw.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  it('precachea la app con la lista de Workbox y resuelve las navegaciones con el index', () => {
    expect(sw).toContain('self as unknown as WorkerScope).__WB_MANIFEST');
    expect(sw).toContain('precacheAndRoute');
    expect(sw).toContain("createHandlerBoundToURL('index.html')");
  });

  it('sirve los MP3 desde la caché descargada por la app, no los precachea ni los descarga solo', () => {
    expect(sw).toContain('caches.match');
    expect(sw).not.toMatch(/cache\.(add|addAll|put)\(/);
  });

  it('NO se activa solo: skipWaiting únicamente al recibir SKIP_WAITING (nunca interrumpe una partida)', () => {
    expect(sw.match(/skipWaiting\(\)/g)).toHaveLength(1);
    expect(sw).toContain("'SKIP_WAITING'");
    expect(sw).not.toContain('clientsClaim');
    expect(sw).not.toMatch(/localStorage|clients\.claim/);
  });

  it('la configuración de Vite excluye el audio del precaché y registra la app «por aviso»', () => {
    const cfg = readFileSync(resolve(root, 'vite.config.ts'), 'utf8');
    expect(cfg).toContain("registerType: 'prompt'");
    expect(cfg).toContain("strategies: 'injectManifest'");
    expect(cfg).toContain("'assets/audio/**'");
    expect(cfg).not.toContain('skipWaiting: true');
  });
});

describe('sin CDN en ejecución', () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx|css|html)$/.test(n)) files.push(p);
    }
  };
  walk(resolve(root, 'src'));
  files.push(resolve(root, 'index.html'));

  it('ningún archivo de la app referencia URLs externas ni CDNs conocidas', () => {
    for (const f of files) {
      const text = readFileSync(f, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
      expect(text, f).not.toMatch(
        /googleapis|gstatic|cdn\.|cdnjs|unpkg|jsdelivr|fonts\.|bootstrapcdn/i,
      );
      // Solo se admite el espacio de nombres SVG (no es una petición).
      const urls = [...text.matchAll(/https?:\/\/[^\s'"`)]+/g)].map((m) => m[0]);
      expect(
        urls.filter((u) => !u.startsWith('http://www.w3.org/')),
        f,
      ).toEqual([]);
    }
  });

  it('las fuentes salen de paquetes locales (@fontsource), no de la red', () => {
    const css = readFileSync(resolve(root, 'src/styles/index.css'), 'utf8');
    expect(css).toMatch(/@fontsource/);
    expect(css).not.toMatch(/url\(\s*['"]?https?:/);
  });
});

describe('actualización segura', () => {
  it('solo se permite fuera de las partidas (ni en /play ni con un juego montado)', () => {
    expect(isSafeToUpdate('#/', null)).toBe(true);
    expect(isSafeToUpdate('#/worlds/animals', null)).toBe(true);
    expect(isSafeToUpdate('#/play/animals-guess', null)).toBe(false);
    expect(isSafeToUpdate('#/play/fruits-memory', 'FruitsMemoryScene')).toBe(false);
    expect(isSafeToUpdate('#/', 'MainScene')).toBe(false);
    expect(isSafeToUpdate('#/dev/engine', null)).toBe(false);
  });
});
