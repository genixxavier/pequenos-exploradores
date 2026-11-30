import { downloadMedia, pruneMedia, verifyMedia } from './mediaDownloader';
import type {
  CacheLike,
  DownloadFailure,
  DownloadFailureReason,
  DownloadProgress,
  MediaManifest,
} from './types';

export type OfflinePhase =
  | 'unsupported' // sin Service Worker / Cache API / contexto seguro, o el registro falló
  | 'checking'
  | 'idle' // la app está lista pero faltan recursos por descargar
  | 'downloading'
  | 'ready' // TODO guardado y verificado: se puede jugar sin conexión
  | 'error';

export type OfflineErrorKind =
  | DownloadFailureReason
  | 'manifest' // no se pudo leer la lista de recursos
  | 'no-space' // el navegador avisa de que no cabe (antes de empezar)
  | 'app-not-cached'; // el Service Worker no tiene la app precacheada

export interface OfflineState {
  phase: OfflinePhase;
  /** Por qué no se soporta (solo con `unsupported`). */
  unsupportedReason:
    'no-service-worker' | 'no-cache-api' | 'insecure-context' | 'registration-failed' | null;
  /** La app (HTML/JS/CSS/fuentes) está precacheada por el Service Worker. */
  appReady: boolean;
  online: boolean;
  /** Versión del conjunto de recursos multimedia. */
  version: string | null;
  progress: DownloadProgress;
  failed: DownloadFailure[];
  error: OfflineErrorKind | null;
}

export interface CacheStorageLike {
  open: (name: string) => Promise<CacheLike>;
  match: (url: string, options?: { ignoreSearch?: boolean }) => Promise<Response | undefined>;
}

export interface OfflineDeps {
  /** Base de despliegue (`/`). */
  base: string;
  cacheName?: string;
  /** `false` si no hay `navigator.serviceWorker`. */
  hasServiceWorker: boolean;
  isSecureContext: boolean;
  /** Se resuelve a `true` cuando el Service Worker quedó registrado y activo. */
  registered: Promise<boolean>;
  caches: CacheStorageLike | null;
  fetchImpl?: typeof fetch;
  isOnline: () => boolean;
  storage?: {
    estimate?: () => Promise<{ quota?: number; usage?: number }>;
    persist?: () => Promise<boolean>;
  } | null;
  sleep?: (ms: number) => Promise<void>;
  retries?: number;
  backoffMs?: number;
}

/** % descargado (0–100). */
export const percentOf = (s: OfflineState): number =>
  s.progress.total === 0 ? 0 : Math.round((s.progress.done / s.progress.total) * 100);

/**
 * Lee la lista de archivos del juego: de la red si hay conexión y, si no, de la copia que el
 * Service Worker precachea con la app. `null` si no se puede leer de ningún sitio.
 */
export async function loadMediaManifest(
  base: string,
  doFetch: typeof fetch,
  caches: Pick<CacheStorageLike, 'match'> | null,
): Promise<MediaManifest | null> {
  const url = `${base}media-manifest.json`;
  try {
    const res = await doFetch(url, { cache: 'no-store' });
    if (res.ok) return (await res.json()) as MediaManifest;
  } catch {
    // Sin red: se usa la copia precacheada.
  }
  try {
    const hit = await caches?.match(url, { ignoreSearch: true });
    if (hit?.ok) return (await hit.json()) as MediaManifest;
  } catch {
    // Nada más que intentar.
  }
  return null;
}

export const MEDIA_CACHE = 'pe-media-v1';
const EMPTY: DownloadProgress = { done: 0, total: 0, bytesDone: 0, bytesTotal: 0 };

const initial = (online: boolean): OfflineState => ({
  phase: 'checking',
  unsupportedReason: null,
  appReady: false,
  online,
  version: null,
  progress: EMPTY,
  failed: [],
  error: null,
});

/**
 * Orquesta la disponibilidad offline: comprueba que el Service Worker tiene la app, descarga de
 * forma controlada los MP3 a la Cache API y SOLO declara `ready` cuando `verifyMedia` confirma,
 * leyendo la caché, que todos los recursos necesarios están guardados y son válidos.
 * Sin dependencias de React ni del DOM (todo se inyecta): se prueba con cachés y redes falsas.
 */
export class OfflineManager {
  private state: OfflineState;
  private readonly listeners = new Set<(s: OfflineState) => void>();
  private manifest: MediaManifest | null = null;
  private abort: AbortController | null = null;
  private running = false;

  constructor(private readonly deps: OfflineDeps) {
    this.state = initial(deps.isOnline());
  }

  getState = (): OfflineState => this.state;

  subscribe = (fn: (s: OfflineState) => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private set(patch: Partial<OfflineState>): void {
    this.state = { ...this.state, ...patch };
    for (const fn of [...this.listeners]) fn(this.state);
  }

  private unsupported(reason: NonNullable<OfflineState['unsupportedReason']>): void {
    this.set({ phase: 'unsupported', unsupportedReason: reason });
  }

  /** Comprueba el estado actual y, si está online y falta algo, empieza a descargar. */
  async init(): Promise<void> {
    const { deps } = this;
    if (!deps.hasServiceWorker) {
      this.unsupported('no-service-worker');
      return;
    }
    if (!deps.isSecureContext) {
      this.unsupported('insecure-context');
      return;
    }
    if (!deps.caches) {
      this.unsupported('no-cache-api');
      return;
    }
    this.set({ phase: 'checking' });
    if (!(await deps.registered)) {
      this.unsupported('registration-failed');
      return;
    }

    const base = deps.base;
    const appCached = await deps.caches
      .match(`${base}index.html`, { ignoreSearch: true })
      .then((r) => Boolean(r))
      .catch(() => false);
    this.set({ appReady: appCached });

    const manifest = await this.loadManifest();
    if (!manifest) {
      this.set({ phase: 'error', error: 'manifest' });
      return;
    }
    this.manifest = manifest;
    this.set({
      version: manifest.version,
      progress: {
        done: 0,
        total: manifest.files.length,
        bytesDone: 0,
        bytesTotal: manifest.files.reduce((n, f) => n + f.size, 0),
      },
    });

    const cache = await deps.caches.open(deps.cacheName ?? MEDIA_CACHE).catch(() => null);
    if (!cache) {
      this.set({ phase: 'error', error: 'storage-error' });
      return;
    }
    const report = await verifyMedia(cache, manifest.files, base);
    if (report.ok && appCached) {
      this.set({
        phase: 'ready',
        error: null,
        failed: [],
        progress: {
          ...this.state.progress,
          done: manifest.files.length,
          bytesDone: this.state.progress.bytesTotal,
        },
      });
      return;
    }
    if (!appCached) this.set({ phase: 'idle', error: 'app-not-cached' });
    else this.set({ phase: 'idle', error: null });
    if (this.state.online && appCached) await this.start();
  }

  private loadManifest(): Promise<MediaManifest | null> {
    const { deps } = this;
    return loadMediaManifest(deps.base, deps.fetchImpl ?? fetch.bind(globalThis), deps.caches);
  }

  /** Descarga lo que falta y verifica. Idempotente: ignora llamadas mientras ya descarga. */
  async start(): Promise<void> {
    const { deps } = this;
    if (this.running || !this.manifest || !deps.caches) return;
    this.running = true;
    const { files } = this.manifest;
    const base = deps.base;
    this.abort = new AbortController();
    try {
      const need = this.state.progress.bytesTotal;
      const est = await deps.storage?.estimate?.().catch(() => undefined);
      if (est?.quota !== undefined && est.usage !== undefined && est.quota - est.usage < need) {
        this.set({ phase: 'error', error: 'no-space', failed: [] });
        return;
      }
      // Pide almacenamiento persistente (el navegador puede ignorarlo): evita que lo expulse.
      void deps.storage?.persist?.().catch(() => undefined);

      this.set({ phase: 'downloading', error: null, failed: [] });
      const cache = await deps.caches.open(deps.cacheName ?? MEDIA_CACHE);
      const report = await downloadMedia({
        cache,
        files,
        base,
        signal: this.abort.signal,
        ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
        ...(deps.sleep ? { sleep: deps.sleep } : {}),
        ...(deps.retries !== undefined ? { retries: deps.retries } : {}),
        ...(deps.backoffMs !== undefined ? { backoffMs: deps.backoffMs } : {}),
        onProgress: (progress) => {
          this.set({ progress });
        },
      });
      if (report.aborted) {
        this.set({ phase: 'idle', failed: [], error: null });
        return;
      }

      // «Listo» solo si la caché lo confirma, no porque la descarga no haya fallado.
      const check = await verifyMedia(cache, files, base);
      if (report.failed.length === 0 && check.ok && this.state.appReady) {
        await pruneMedia(cache, files, base);
        this.set({ phase: 'ready', error: null, failed: [] });
      } else {
        const failed = report.failed;
        const kind: OfflineErrorKind =
          failed[0]?.reason ?? (this.state.appReady ? 'size-mismatch' : 'app-not-cached');
        this.set({ phase: 'error', error: kind, failed });
      }
    } catch (e) {
      const quota = e instanceof DOMException && e.name === 'QuotaExceededError';
      this.set({ phase: 'error', error: quota ? 'storage-full' : 'storage-error' });
    } finally {
      this.running = false;
      this.abort = null;
    }
  }

  cancel(): void {
    this.abort?.abort();
  }

  retry(): Promise<void> {
    return this.start();
  }

  /** Cambio de conectividad. Al volver la red, retoma una descarga pendiente o fallida. */
  setOnline(online: boolean): void {
    this.set({ online });
    const { phase, appReady } = this.state;
    if (online && appReady && (phase === 'idle' || phase === 'error')) void this.start();
  }
}
