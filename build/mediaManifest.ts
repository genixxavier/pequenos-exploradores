import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

export interface MediaFile {
  /** Ruta relativa a la base de despliegue, p. ej. `assets/audio/animals/onomatopoeia/dog.mp3`. */
  url: string;
  size: number;
  /** Huella corta del contenido: detecta un archivo cambiado con el mismo tamaño. */
  rev: string;
}

export interface MediaManifest {
  /** Cambia si cambia cualquier archivo (nombre, tamaño o contenido). */
  version: string;
  files: MediaFile[];
}

const AUDIO_DIR = 'assets/audio';

const walk = (dir: string): string[] =>
  !existsSync(dir)
    ? []
    : readdirSync(dir).flatMap((name) => {
        const p = join(dir, name);
        return statSync(p).isDirectory() ? walk(p) : [p];
      });

/** Lista los MP3 REALES de `public/` (los que faltan por grabar no se descargan ni se exigen). */
export function buildMediaManifest(publicDir: string): MediaManifest {
  const root = resolve(publicDir);
  const files = walk(resolve(root, AUDIO_DIR))
    .filter((f) => f.endsWith('.mp3') && !/fixture/i.test(f))
    .map((f): MediaFile => {
      const bytes = readFileSync(f);
      return {
        url: relative(root, f).split(sep).join('/'),
        size: bytes.length,
        rev: createHash('sha256').update(bytes).digest('hex').slice(0, 12),
      };
    })
    .sort((a, b) => a.url.localeCompare(b.url));
  const version = createHash('sha256')
    .update(files.map((f) => `${f.url}:${f.size}:${f.rev}`).join('\n'))
    .digest('hex')
    .slice(0, 12);
  return { version, files };
}

/**
 * Emite `media-manifest.json` (qué MP3 forman el juego offline) en el build y lo sirve en dev.
 * Es la fuente de verdad de «todos los recursos necesarios» para confirmar la disponibilidad offline.
 */
export function mediaManifestPlugin(publicDir = 'public'): Plugin {
  return {
    name: 'pe-media-manifest',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'media-manifest.json',
        source: JSON.stringify(buildMediaManifest(publicDir)),
      });
    },
    configureServer(server) {
      server.middlewares.use('/media-manifest.json', (_req, res) => {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify(buildMediaManifest(publicDir)));
      });
    },
  };
}
