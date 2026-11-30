import { describe, expect, it } from 'vitest';
import { REV_HEADER, downloadMedia, isStored, pruneMedia, verifyMedia } from '@infra/pwa';
import { FILES, FakeCache, bytes, makeNet, quotaError } from '../helpers/fakePwa';

const BASE = '/';
const sleep = () => Promise.resolve();
const opts = (cache: FakeCache, net = makeNet(), extra = {}) => ({
  cache,
  files: FILES,
  base: BASE,
  fetchImpl: net.fetch,
  sleep,
  backoffMs: 0,
  ...extra,
});

describe('downloadMedia', () => {
  it('descarga todo, lo guarda con huella y tamaño y lo verifica en la caché', async () => {
    const cache = new FakeCache();
    const report = await downloadMedia(opts(cache));
    expect(report.failed).toEqual([]);
    expect(report.stored).toHaveLength(FILES.length);
    expect(cache.entries.size).toBe(FILES.length);
    const hit = await cache.match('/assets/audio/fruits/apple-name.mp3');
    expect(hit?.headers.get(REV_HEADER)).toBe('ccc');
    expect(hit?.headers.get('content-type')).toBe('audio/mpeg');
    expect((await hit?.arrayBuffer())?.byteLength).toBe(300);
    expect((await verifyMedia(cache, FILES, BASE)).ok).toBe(true);
  });

  it('informa del progreso: monótono y termina en el total (archivos y bytes)', async () => {
    const seen: number[] = [];
    let last = { done: 0, total: 0, bytesDone: 0, bytesTotal: 0 };
    await downloadMedia(
      opts(new FakeCache(), makeNet(), {
        onProgress: (p: typeof last) => {
          seen.push(p.done);
          last = p;
        },
      }),
    );
    expect(seen[0]).toBe(0);
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
    expect(last).toEqual({ done: 4, total: 4, bytesDone: 750, bytesTotal: 750 });
  });

  it('no vuelve a descargar lo que ya está guardado y es válido; sí lo cambiado', async () => {
    const cache = new FakeCache();
    const net = makeNet();
    await downloadMedia(opts(cache, net));
    const first = net.calls.length;
    await downloadMedia(opts(cache, net));
    expect(net.calls.length).toBe(first); // nada nuevo

    // Un archivo cambió en el servidor (otra huella): solo ese se vuelve a pedir.
    const changed = FILES.map((f) => (f.url.endsWith('dog.mp3') ? { ...f, rev: 'zzz' } : f));
    await downloadMedia(opts(cache, net, { files: changed }));
    expect(net.calls.slice(first)).toEqual(['/assets/audio/animals/onomatopoeia/dog.mp3']);
    const hit = await cache.match('/assets/audio/animals/onomatopoeia/dog.mp3');
    expect(hit?.headers.get(REV_HEADER)).toBe('zzz');
  });

  it('un 200 con HTML (el SPA responde a un archivo inexistente) NO se guarda como audio', async () => {
    const cache = new FakeCache();
    const net = makeNet();
    net.routes.set(
      '/assets/audio/feedback/correct.mp3',
      () =>
        new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } }),
    );
    const report = await downloadMedia(opts(cache, net));
    expect(report.failed).toEqual([expect.objectContaining({ reason: 'not-audio' })]);
    expect(cache.entries.has('/assets/audio/feedback/correct.mp3')).toBe(false);
    expect(net.calls.filter((c) => c.includes('correct.mp3'))).toHaveLength(1); // sin reintentos inútiles
  });

  it('404 → «http» sin reintentos; 500 y errores de red se reintentan y pueden recuperarse', async () => {
    const net = makeNet();
    net.routes.set(
      '/assets/audio/animals/onomatopoeia/cat.mp3',
      () => new Response('x', { status: 404 }),
    );
    let tries = 0;
    net.routes.set('/assets/audio/fruits/apple-name.mp3', () =>
      ++tries < 3
        ? new Response('x', { status: 503 })
        : new Response(bytes(300), { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
    );
    const report = await downloadMedia(opts(new FakeCache(), net, { retries: 2 }));
    expect(report.failed).toEqual([
      expect.objectContaining({ url: 'assets/audio/animals/onomatopoeia/cat.mp3', reason: 'http' }),
    ]);
    expect(net.calls.filter((c) => c.includes('cat.mp3'))).toHaveLength(1);
    expect(tries).toBe(3);
    expect(report.stored).toContain('assets/audio/fruits/apple-name.mp3');
  });

  it('sin red tras agotar los reintentos: «network» (y nunca lanza)', async () => {
    const net = makeNet();
    net.offline = true;
    const report = await downloadMedia(opts(new FakeCache(), net, { retries: 1 }));
    expect(report.stored).toEqual([]);
    expect(report.failed).toHaveLength(FILES.length);
    expect(report.failed.every((f) => f.reason === 'network')).toBe(true);
    expect(net.calls.length).toBe(FILES.length * 2); // 1 intento + 1 reintento por archivo
  });

  it('un archivo incompleto (tamaño distinto) se rechaza', async () => {
    const net = makeNet();
    net.routes.set(
      '/assets/audio/feedback/correct.mp3',
      () => new Response(bytes(10), { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
    );
    const cache = new FakeCache();
    const report = await downloadMedia(opts(cache, net, { retries: 0 }));
    expect(report.failed).toEqual([expect.objectContaining({ reason: 'size-mismatch' })]);
    expect(cache.entries.has('/assets/audio/feedback/correct.mp3')).toBe(false);
  });

  it('sin espacio (QuotaExceededError): «storage-full» y se detiene el resto', async () => {
    const cache = new FakeCache();
    cache.putError = quotaError();
    const report = await downloadMedia(opts(cache, makeNet(), { concurrency: 1 }));
    expect(report.failed[0]?.reason).toBe('storage-full');
    expect(cache.puts).toBe(1); // no insiste con los demás
    expect(report.stored).toEqual([]);
  });

  it('otro error de la Cache API → «storage-error»', async () => {
    const cache = new FakeCache();
    cache.putError = new Error('disco');
    const report = await downloadMedia(opts(cache, makeNet(), { concurrency: 1 }));
    expect(report.failed[0]?.reason).toBe('storage-error');
  });

  it('se puede cancelar: informa aborted y deja lo ya guardado', async () => {
    const ctrl = new AbortController();
    const cache = new FakeCache();
    const net = makeNet();
    let n = 0;
    const slow = net.fetch;
    net.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      if (++n === 2) ctrl.abort();
      return slow(input, init);
    };
    const report = await downloadMedia(opts(cache, net, { signal: ctrl.signal, concurrency: 1 }));
    expect(report.aborted).toBe(true);
    expect(report.stored.length).toBeLessThan(FILES.length);
  });

  it('respeta la concurrencia máxima', async () => {
    const net = makeNet();
    await downloadMedia(opts(new FakeCache(), net, { concurrency: 2 }));
    expect(net.inFlight.max).toBeLessThanOrEqual(2);
    expect(net.inFlight.max).toBeGreaterThan(1);
  });
});

describe('verifyMedia / isStored / pruneMedia', () => {
  it('detecta lo que falta y lo que no es lo esperado (huella o tamaño)', async () => {
    const cache = new FakeCache();
    await downloadMedia(opts(cache));
    cache.entries.delete('/assets/audio/feedback/correct.mp3');
    const dog = cache.entries.get('/assets/audio/animals/onomatopoeia/dog.mp3')!;
    cache.entries.set('/assets/audio/animals/onomatopoeia/dog.mp3', { ...dog, body: bytes(99) });
    const cat = cache.entries.get('/assets/audio/animals/onomatopoeia/cat.mp3')!;
    cache.entries.set('/assets/audio/animals/onomatopoeia/cat.mp3', {
      ...cat,
      headers: [['x-pe-rev', 'otra']],
    });
    const report = await verifyMedia(cache, FILES, BASE);
    expect(report.ok).toBe(false);
    expect(report.missing).toEqual(['assets/audio/feedback/correct.mp3']);
    expect(report.invalid.sort()).toEqual([
      'assets/audio/animals/onomatopoeia/cat.mp3',
      'assets/audio/animals/onomatopoeia/dog.mp3',
    ]);
    expect(await isStored(cache, FILES[0]!, BASE)).toBe(false);
  });

  it('pruneMedia borra solo lo que ya no forma parte del juego', async () => {
    const cache = new FakeCache();
    await downloadMedia(opts(cache));
    cache.entries.set('/assets/audio/old/viejo.mp3', { body: bytes(5), headers: [] });
    expect(await pruneMedia(cache, FILES, BASE)).toBe(1);
    expect(cache.entries.has('/assets/audio/old/viejo.mp3')).toBe(false);
    expect(cache.entries.size).toBe(FILES.length);
  });

  it('con una base de despliegue distinta de «/»', async () => {
    const cache = new FakeCache();
    const net = makeNet();
    const nested = (await downloadMedia({ ...opts(cache, net), base: '/app/' })).failed;
    expect(nested.length).toBe(FILES.length); // el servidor falso solo sirve en «/»
    expect((await verifyMedia(cache, FILES, '/app/')).ok).toBe(false);
  });
});
