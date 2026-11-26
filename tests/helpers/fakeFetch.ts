import type { FetchLike } from '@infra/audio/AudioManager';

export type Route =
  | string
  | { body: string; delayMs?: number; status?: number; contentType?: string }
  | { status: number }
  | { html: true }
  | { reject: true };

export interface FakeFetch {
  fetch: FetchLike;
  calls: string[];
  /** Descargas en curso en este momento y el máximo alcanzado. */
  inFlight: () => number;
  maxInFlight: () => number;
  signals: Map<string, AbortSignal | undefined>;
}

/**
 * fetch en memoria: el cuerpo del «MP3» es texto (la clave) que el backend falso usa como etiqueta.
 * Una URL sin ruta responde 404.
 */
export function makeFetch(routes: Record<string, Route>): FakeFetch {
  const calls: string[] = [];
  const signals = new Map<string, AbortSignal | undefined>();
  let inFlight = 0;
  let max = 0;

  const fetch: FetchLike = async (url, init) => {
    calls.push(url);
    signals.set(url, init?.signal);
    inFlight += 1;
    max = Math.max(max, inFlight);
    try {
      const route = routes[url];
      const delay =
        route && typeof route === 'object' && 'delayMs' in route ? (route.delayMs ?? 0) : 0;
      if (delay > 0) await new Promise((r) => setTimeout(r, delay));
      if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      if (route === undefined) return new Response('not found', { status: 404 });
      if (typeof route === 'string')
        return new Response(route, { status: 200, headers: { 'content-type': 'audio/mpeg' } });
      if ('reject' in route) throw new TypeError('Failed to fetch');
      if ('html' in route)
        return new Response('<!doctype html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        });
      if ('body' in route) {
        return new Response(route.body, {
          status: route.status ?? 200,
          headers: { 'content-type': route.contentType ?? 'audio/mpeg' },
        });
      }
      return new Response('', { status: route.status });
    } finally {
      inFlight -= 1;
    }
  };

  return { fetch, calls, signals, inFlight: () => inFlight, maxInFlight: () => max };
}
