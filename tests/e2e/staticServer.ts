import { readFileSync, existsSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize } from 'node:path';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};

export interface StaticServer {
  url: string;
  /** Cambia el contenido de `sw.js` (añade un comentario): simula publicar una versión nueva. */
  setVersion: (v: string) => void;
  close: () => Promise<void>;
}

/**
 * Servidor estático de `dist/` con control de la versión del Service Worker. Se usa para probar la
 * actualización de versiones: el navegador ve un `sw.js` distinto y debe dejarlo «esperando».
 */
export async function serveDist(dist = join(process.cwd(), 'dist')): Promise<StaticServer> {
  let version = 'v1';
  const server: Server = createServer((req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/'));
    let file = join(dist, path === '/' ? 'index.html' : path);
    if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory())
      file = join(dist, 'index.html');
    let body = readFileSync(file);
    if (path === '/sw.js') body = Buffer.from(`${body.toString('utf8')}\n// version:${version}\n`);
    res.writeHead(200, {
      'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(body);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return {
    url: `http://127.0.0.1:${port}`,
    setVersion: (v) => {
      version = v;
    },
    close: () =>
      new Promise<void>((r) => {
        server.close(() => {
          r();
        });
      }),
  };
}
