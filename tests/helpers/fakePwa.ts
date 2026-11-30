import type { CacheLike, MediaFile } from '@infra/pwa';
import type { CacheStorageLike } from '@infra/pwa';

/** Cache API en memoria con fallos programables. */
export class FakeCache implements CacheLike {
  readonly entries = new Map<string, { body: ArrayBuffer; headers: [string, string][] }>();
  /** Error que lanzará `put` (p. ej. QuotaExceededError) o null. */
  putError: Error | null = null;
  /** URLs cuyo `put` «funciona» pero no guarda nada (simula una escritura perdida). */
  silentlyDrop = new Set<string>();
  puts = 0;

  match(url: string): Promise<Response | undefined> {
    const e = this.entries.get(url);
    return Promise.resolve(e ? new Response(e.body.slice(0), { headers: e.headers }) : undefined);
  }
  async put(url: string, response: Response): Promise<void> {
    this.puts += 1;
    if (this.putError) throw this.putError;
    const body = await response.arrayBuffer();
    if (this.silentlyDrop.has(url)) return;
    this.entries.set(url, { body, headers: [...response.headers.entries()] });
  }
  delete(url: string): Promise<boolean> {
    return Promise.resolve(this.entries.delete(url));
  }
  keys(): Promise<readonly { url: string }[]> {
    return Promise.resolve([...this.entries.keys()].map((url) => ({ url })));
  }
}

export class FakeCacheStorage implements CacheStorageLike {
  readonly caches = new Map<string, FakeCache>();
  /** Respuestas que `match` encuentra fuera de las cachés con nombre (el precaché de la app). */
  readonly precache = new Map<string, Response>();
  failOpen = false;

  open(name: string): Promise<CacheLike> {
    if (this.failOpen) return Promise.reject(new Error('open falló'));
    let c = this.caches.get(name);
    if (!c) {
      c = new FakeCache();
      this.caches.set(name, c);
    }
    return Promise.resolve(c);
  }
  match(url: string): Promise<Response | undefined> {
    const path = new URL(url, 'http://x').pathname;
    const hit = this.precache.get(path);
    return Promise.resolve(hit ? hit.clone() : undefined);
  }
}

/** URL de lo que recibe `fetch`. */
export const urlOf = (input: RequestInfo | URL): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

export const bytes = (n: number, fill = 7): ArrayBuffer => new Uint8Array(n).fill(fill).buffer;

export const FILES: MediaFile[] = [
  { url: 'assets/audio/animals/onomatopoeia/dog.mp3', size: 100, rev: 'aaa' },
  { url: 'assets/audio/animals/onomatopoeia/cat.mp3', size: 200, rev: 'bbb' },
  { url: 'assets/audio/fruits/apple-name.mp3', size: 300, rev: 'ccc' },
  { url: 'assets/audio/feedback/correct.mp3', size: 150, rev: 'ddd' },
];

export interface FakeNet {
  fetch: typeof fetch;
  calls: string[];
  /** Respuestas por ruta (sin base). Si no hay, 404. */
  routes: Map<string, () => Response | Promise<Response>>;
  inFlight: { now: number; max: number };
  /** Si es true, toda petición lanza (sin red). */
  offline: boolean;
}

export function makeNet(files: readonly MediaFile[] = FILES): FakeNet {
  const net: FakeNet = {
    calls: [],
    routes: new Map(),
    inFlight: { now: 0, max: 0 },
    offline: false,
    fetch: undefined as unknown as typeof fetch,
  };
  for (const f of files) {
    net.routes.set(
      `/${f.url}`,
      () => new Response(bytes(f.size), { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
    );
  }
  net.routes.set(
    '/media-manifest.json',
    () =>
      new Response(JSON.stringify({ version: 'v1', files }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
  );
  net.fetch = async (input: RequestInfo | URL) => {
    const path = new URL(urlOf(input), 'http://x').pathname;
    net.calls.push(path);
    if (net.offline) throw new TypeError('Failed to fetch');
    net.inFlight.now += 1;
    net.inFlight.max = Math.max(net.inFlight.max, net.inFlight.now);
    try {
      await new Promise((r) => setTimeout(r, 1));
      const route = net.routes.get(path);
      return route ? await route() : new Response('no', { status: 404 });
    } finally {
      net.inFlight.now -= 1;
    }
  };
  return net;
}

export const quotaError = (): Error => {
  const e = new Error('cuota');
  e.name = 'QuotaExceededError';
  return e;
};
