import type {
  CacheLike,
  DownloadFailure,
  DownloadFailureReason,
  DownloadProgress,
  DownloadReport,
  MediaFile,
} from './types';

/** Cabecera propia donde se guarda la huella del archivo junto a la respuesta cacheada. */
export const REV_HEADER = 'x-pe-rev';

/** Ruta (sin origen ni query) de una URL absoluta o relativa. */
const pathOf = (url: string): string =>
  url.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, '').split(/[?#]/)[0] ?? '';

const join = (base: string, url: string): string =>
  `${base.endsWith('/') ? base : `${base}/`}${url}`;

export interface DownloadOptions {
  cache: CacheLike;
  files: readonly MediaFile[];
  /** URL base absoluta o ruta (p. ej. `/`). */
  base: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  onProgress?: (progress: DownloadProgress) => void;
  concurrency?: number;
  /** Reintentos ante fallos de red o 5xx. */
  retries?: number;
  backoffMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

class DownloadError extends Error {
  constructor(
    readonly reason: DownloadFailureReason,
    detail?: string,
  ) {
    super(detail ?? reason);
  }
}

const isQuota = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'name' in e && e.name === 'QuotaExceededError';

const isAudio = (res: Response): boolean => {
  const type = res.headers.get('content-type') ?? '';
  return type.startsWith('audio/') || type === 'application/octet-stream';
};

/** ¿Ya está guardado y es válido (huella y tamaño)? */
export async function isStored(cache: CacheLike, file: MediaFile, base: string): Promise<boolean> {
  const hit = await cache.match(join(base, file.url));
  if (!hit?.ok) return false;
  if (hit.headers.get(REV_HEADER) !== file.rev) return false;
  return (await hit.clone().arrayBuffer()).byteLength === file.size;
}

async function fetchOne(
  file: MediaFile,
  o: Required<Pick<DownloadOptions, 'base' | 'retries' | 'backoffMs' | 'sleep'>> &
    Pick<DownloadOptions, 'signal'> & { fetchImpl: typeof fetch },
): Promise<ArrayBuffer> {
  let lastError: DownloadError | null = null;
  for (let attempt = 0; attempt <= o.retries; attempt++) {
    if (o.signal?.aborted) throw new DownloadError('network', 'cancelada');
    try {
      // `reload`: nunca se guarda una copia vieja del navegador como si fuera la actual.
      const res = await o.fetchImpl(join(o.base, file.url), {
        cache: 'reload',
        ...(o.signal ? { signal: o.signal } : {}),
      });
      if (res.status >= 500) throw new DownloadError('network', `HTTP ${res.status}`);
      if (!res.ok) throw new DownloadError('http', `HTTP ${res.status}`);
      if (!isAudio(res))
        throw new DownloadError('not-audio', res.headers.get('content-type') ?? '');
      const buffer = await res.arrayBuffer();
      if (buffer.byteLength !== file.size)
        throw new DownloadError('size-mismatch', `${buffer.byteLength} ≠ ${file.size}`);
      return buffer;
    } catch (e) {
      const err = e instanceof DownloadError ? e : new DownloadError('network', String(e));
      lastError = err;
      // Solo se reintenta lo que puede arreglarse solo.
      if (err.reason !== 'network' && err.reason !== 'size-mismatch') throw err;
      if (o.signal?.aborted) throw err;
      if (attempt < o.retries) await o.sleep(o.backoffMs * 2 ** attempt);
    }
  }
  throw lastError ?? new DownloadError('network');
}

/**
 * Descarga a la Cache API los MP3 que falten o estén desactualizados, con concurrencia limitada,
 * reintentos, validación de tipo/tamaño y progreso. NUNCA lanza: devuelve un informe. Ante
 * `QuotaExceededError` detiene el resto (no tiene sentido seguir sin espacio).
 */
export async function downloadMedia(options: DownloadOptions): Promise<DownloadReport> {
  const {
    cache,
    files,
    base,
    fetchImpl = fetch.bind(globalThis),
    signal,
    onProgress,
    concurrency = 3,
    retries = 2,
    backoffMs = 400,
    sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  } = options;

  const stored: string[] = [];
  const failed: DownloadFailure[] = [];
  const bytesTotal = files.reduce((n, f) => n + f.size, 0);
  const progress: DownloadProgress = { done: 0, total: files.length, bytesDone: 0, bytesTotal };
  let fatal = false;
  const emit = () => {
    onProgress?.({ ...progress });
  };
  emit();

  const queue = [...files];
  const worker = async (): Promise<void> => {
    for (;;) {
      const file = queue.shift();
      if (!file || fatal || signal?.aborted) return;
      try {
        if (!(await isStored(cache, file, base))) {
          const buffer = await fetchOne(file, {
            base,
            fetchImpl,
            retries,
            backoffMs,
            sleep,
            ...(signal ? { signal } : {}),
          });
          try {
            await cache.put(
              join(base, file.url),
              new Response(buffer, {
                status: 200,
                headers: {
                  'content-type': 'audio/mpeg',
                  'content-length': String(file.size),
                  [REV_HEADER]: file.rev,
                },
              }),
            );
          } catch (e) {
            throw new DownloadError(isQuota(e) ? 'storage-full' : 'storage-error', String(e));
          }
        }
        stored.push(file.url);
      } catch (e) {
        if (signal?.aborted) return;
        const err = e instanceof DownloadError ? e : new DownloadError('network', String(e));
        failed.push({
          url: file.url,
          reason: err.reason,
          ...(err.message ? { detail: err.message } : {}),
        });
        if (err.reason === 'storage-full') fatal = true;
      }
      progress.done += 1;
      progress.bytesDone += file.size;
      emit();
    }
  };

  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  return { stored, failed, aborted: signal?.aborted ?? false, progress };
}

export interface VerifyReport {
  missing: string[];
  invalid: string[];
  ok: boolean;
}

/** Comprueba, leyendo la caché, que TODOS los archivos están y son los esperados. */
export async function verifyMedia(
  cache: CacheLike,
  files: readonly MediaFile[],
  base: string,
): Promise<VerifyReport> {
  const missing: string[] = [];
  const invalid: string[] = [];
  for (const file of files) {
    const hit = await cache.match(join(base, file.url));
    if (!hit) missing.push(file.url);
    else if (!(await isStored(cache, file, base))) invalid.push(file.url);
  }
  return { missing, invalid, ok: missing.length === 0 && invalid.length === 0 };
}

/** Borra de la caché lo que ya no forma parte del juego (solo tras verificar la versión nueva). */
export async function pruneMedia(
  cache: CacheLike,
  files: readonly MediaFile[],
  base: string,
): Promise<number> {
  const keep = new Set(files.map((f) => pathOf(join(base, f.url))));
  let removed = 0;
  for (const req of await cache.keys()) {
    const path = pathOf(req.url);
    if (!keep.has(path) && (await cache.delete(req.url))) removed += 1;
  }
  return removed;
}
