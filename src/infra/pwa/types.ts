/** Un MP3 que forma parte del juego offline (lo emite `media-manifest.json` en el build). */
export interface MediaFile {
  /** Ruta relativa a la base de despliegue. */
  url: string;
  size: number;
  /** Huella corta del contenido. */
  rev: string;
}

export interface MediaManifest {
  version: string;
  files: MediaFile[];
}

/** Subconjunto de la Cache API que se usa (permite inyectar una caché falsa en las pruebas). */
export interface CacheLike {
  match: (url: string) => Promise<Response | undefined>;
  put: (url: string, response: Response) => Promise<void>;
  delete: (url: string) => Promise<boolean>;
  keys: () => Promise<readonly { url: string }[]>;
}

export type DownloadFailureReason =
  | 'network' // sin conexión o servidor caído (se reintenta)
  | 'http' // respuesta HTTP no válida
  | 'not-audio' // respondió, pero no es un MP3 (p. ej. el HTML de un SPA para un archivo inexistente)
  | 'size-mismatch' // llegó incompleto o distinto de lo esperado
  | 'storage-full' // sin espacio (QuotaExceededError)
  | 'storage-error'; // la Cache API falló por otro motivo

export interface DownloadFailure {
  url: string;
  reason: DownloadFailureReason;
  detail?: string;
}

export interface DownloadProgress {
  done: number;
  total: number;
  bytesDone: number;
  bytesTotal: number;
}

export interface DownloadReport {
  /** Archivos guardados (o ya guardados y válidos). */
  stored: string[];
  failed: DownloadFailure[];
  aborted: boolean;
  progress: DownloadProgress;
}
