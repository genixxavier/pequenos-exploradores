import { describe, expect, it, vi } from 'vitest';
import { MEDIA_CACHE, OfflineManager, type OfflineDeps, type OfflinePhase } from '@infra/pwa';
import type { FakeCache } from '../helpers/fakePwa';
import { FILES, FakeCacheStorage, bytes, makeNet, quotaError, urlOf } from '../helpers/fakePwa';

const indexHit = () => new Response('<html>', { status: 200 });

function setup(over: Partial<OfflineDeps> = {}, opts: { appCached?: boolean } = {}) {
  const net = makeNet();
  const storage = new FakeCacheStorage();
  if (opts.appCached !== false) storage.precache.set('/index.html', indexHit());
  const deps: OfflineDeps = {
    base: '/',
    hasServiceWorker: true,
    isSecureContext: true,
    registered: Promise.resolve(true),
    caches: storage,
    fetchImpl: net.fetch,
    isOnline: () => true,
    storage: null,
    sleep: () => Promise.resolve(),
    backoffMs: 0,
    retries: 1,
    ...over,
  };
  const manager = new OfflineManager(deps);
  const phases: OfflinePhase[] = [];
  manager.subscribe((s) => {
    if (phases.at(-1) !== s.phase) phases.push(s.phase);
  });
  const cache = async () => (await storage.open(MEDIA_CACHE)) as unknown as FakeCache;
  return { manager, net, storage, phases, cache };
}

describe('OfflineManager: soporte', () => {
  it.each([
    [{ hasServiceWorker: false }, 'no-service-worker'],
    [{ isSecureContext: false }, 'insecure-context'],
    [{ caches: null }, 'no-cache-api'],
    [{ registered: Promise.resolve(false) }, 'registration-failed'],
  ] as const)('sin soporte (%#): fase «unsupported» y no descarga nada', async (over, reason) => {
    const t = setup(over);
    await t.manager.init();
    expect(t.manager.getState()).toMatchObject({ phase: 'unsupported', unsupportedReason: reason });
    expect(t.net.calls).toEqual([]);
  });
});

describe('OfflineManager: descarga y confirmación', () => {
  it('descarga todo y solo entonces declara «ready» (verificado en la caché)', async () => {
    const t = setup();
    await t.manager.init();
    expect(t.phases).toEqual(['checking', 'idle', 'downloading', 'ready']);
    const s = t.manager.getState();
    expect(s).toMatchObject({ phase: 'ready', appReady: true, error: null, version: 'v1' });
    expect(s.progress).toEqual({ done: 4, total: 4, bytesDone: 750, bytesTotal: 750 });
    expect((await t.cache()).entries.size).toBe(FILES.length);
  });

  it('NO está «ready» mientras descarga: el progreso sube y la fase es «downloading»', async () => {
    const t = setup();
    const during: { phase: OfflinePhase; done: number }[] = [];
    t.manager.subscribe((s) => during.push({ phase: s.phase, done: s.progress.done }));
    await t.manager.init();
    const downloading = during.filter((d) => d.phase === 'downloading');
    expect(downloading.length).toBeGreaterThan(1);
    expect(downloading.at(-1)?.done).toBeLessThanOrEqual(4);
    expect(during.findIndex((d) => d.phase === 'ready')).toBeGreaterThan(
      during.findLastIndex((d) => d.phase === 'downloading'),
    );
  });

  it('si ya está todo guardado y válido, es «ready» sin descargar', async () => {
    const t = setup();
    await t.manager.init();
    const second = setup();
    // Misma caché de medios (otra «sesión»): se reutiliza.
    second.storage.caches.set(MEDIA_CACHE, await t.cache());
    second.net.calls.length = 0;
    await second.manager.init();
    expect(second.manager.getState().phase).toBe('ready');
    expect(second.net.calls).toEqual(['/media-manifest.json']); // solo la lista, ningún MP3
  });

  it('un archivo que falla deja «error» con el detalle y NUNCA «ready»; reintentar lo arregla', async () => {
    const t = setup();
    t.net.routes.set(
      '/assets/audio/fruits/apple-name.mp3',
      () => new Response('x', { status: 404 }),
    );
    await t.manager.init();
    let s = t.manager.getState();
    expect(s.phase).toBe('error');
    expect(s.error).toBe('http');
    expect(s.failed).toEqual([
      expect.objectContaining({ url: 'assets/audio/fruits/apple-name.mp3' }),
    ]);
    expect(t.phases).not.toContain('ready');

    t.net.routes.set(
      '/assets/audio/fruits/apple-name.mp3',
      () => new Response(bytes(300), { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
    );
    await t.manager.retry();
    s = t.manager.getState();
    expect(s).toMatchObject({ phase: 'ready', error: null, failed: [] });
  });

  it('una escritura perdida (put «correcto» que no guarda) NO se da por buena: lo detecta la verificación', async () => {
    const t = setup();
    (await t.cache()).silentlyDrop.add('/assets/audio/feedback/correct.mp3');
    await t.manager.init();
    expect(t.manager.getState().phase).toBe('error');
    expect(t.phases).not.toContain('ready');
  });

  it('sin espacio (cuota) → «storage-full», no «ready»', async () => {
    const t = setup();
    (await t.cache()).putError = quotaError();
    await t.manager.init();
    expect(t.manager.getState()).toMatchObject({ phase: 'error', error: 'storage-full' });
  });

  it('el navegador avisa de que no cabe: «no-space» antes de descargar nada', async () => {
    const t = setup({ storage: { estimate: () => Promise.resolve({ quota: 1000, usage: 600 }) } });
    await t.manager.init();
    expect(t.manager.getState()).toMatchObject({ phase: 'error', error: 'no-space' });
    expect(t.net.calls).toEqual(['/media-manifest.json']);
  });

  it('pide almacenamiento persistente cuando va a descargar', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    const t = setup({
      storage: { estimate: () => Promise.resolve({ quota: 1e9, usage: 0 }), persist },
    });
    await t.manager.init();
    expect(persist).toHaveBeenCalledOnce();
  });

  it('el Cache API roto al abrir (storage-error) tampoco da «ready»', async () => {
    const t = setup();
    t.storage.failOpen = true;
    await t.manager.init();
    expect(t.manager.getState()).toMatchObject({ phase: 'error', error: 'storage-error' });
  });

  it('la app no está precacheada: nunca «ready» aunque los MP3 estén (error app-not-cached)', async () => {
    const t = setup({}, { appCached: false });
    await t.manager.init();
    expect(t.manager.getState().appReady).toBe(false);
    expect(t.manager.getState().phase).not.toBe('ready');
    expect(t.manager.getState().error).toBe('app-not-cached');
  });

  it('se puede cancelar a mitad: vuelve a «idle» sin error y sin «ready»', async () => {
    const t = setup();
    const ref: { m: OfflineManager | null } = { m: null };
    let n = 0;
    const wrapped = ((input: RequestInfo | URL, init?: RequestInit) => {
      if (urlOf(input).endsWith('.mp3') && ++n === 2) ref.m?.cancel();
      return t.net.fetch(input, init);
    }) as typeof fetch;
    const m = new OfflineManager({
      base: '/',
      hasServiceWorker: true,
      isSecureContext: true,
      registered: Promise.resolve(true),
      caches: t.storage,
      fetchImpl: wrapped,
      isOnline: () => true,
      sleep: () => Promise.resolve(),
      backoffMs: 0,
      retries: 0,
    });
    ref.m = m;
    await m.init();
    expect(m.getState()).toMatchObject({ phase: 'idle', error: null });
    expect(m.getState().progress.done).toBeLessThan(FILES.length);
  });

  it('start() es idempotente: dos llamadas seguidas no descargan dos veces', async () => {
    const t = setup({ isOnline: () => false });
    await t.manager.init(); // offline: queda en idle sin descargar
    expect(t.manager.getState().phase).toBe('idle');
    t.manager.setOnline(true); // dispara una descarga…
    void t.manager.start(); // …y una llamada extra
    await vi.waitFor(() => {
      expect(t.manager.getState().phase).toBe('ready');
    });
    const mp3s = t.net.calls.filter((c) => c.endsWith('.mp3'));
    expect(mp3s).toHaveLength(FILES.length);
  });
});

describe('OfflineManager: conectividad', () => {
  it('sin red y sin copia de la lista de archivos: «error manifest» (no se inventa nada)', async () => {
    const t = setup({ isOnline: () => false });
    t.net.offline = true;
    await t.manager.init(); // sin red y sin copia: no hay lista de archivos
    expect(t.manager.getState().phase).toBe('error');
    expect(t.manager.getState().error).toBe('manifest');
  });

  it('con la lista ya guardada y red caída: sigue pudiendo comprobar su estado', async () => {
    const t = setup();
    await t.manager.init();
    // Sesión siguiente SIN red: la lista viene del precaché y la caché de medios está completa.
    const offline = setup({ isOnline: () => false });
    offline.storage.caches.set(MEDIA_CACHE, await t.cache());
    offline.storage.precache.set(
      '/media-manifest.json',
      new Response(JSON.stringify({ version: 'v1', files: FILES }), { status: 200 }),
    );
    offline.net.offline = true;
    await offline.manager.init();
    expect(offline.manager.getState()).toMatchObject({ phase: 'ready', online: false });
  });

  it('descarga fallida por falta de red: al volver «online» se reintenta sola', async () => {
    const t = setup();
    t.net.routes.set('/assets/audio/fruits/apple-name.mp3', () => {
      throw new TypeError('Failed to fetch');
    });
    await t.manager.init();
    expect(t.manager.getState()).toMatchObject({ phase: 'error', error: 'network' });
    t.net.routes.set(
      '/assets/audio/fruits/apple-name.mp3',
      () => new Response(bytes(300), { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
    );
    t.manager.setOnline(true);
    await vi.waitFor(() => {
      expect(t.manager.getState().phase).toBe('ready');
    });
  });
});
