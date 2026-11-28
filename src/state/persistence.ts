import type { StorageService } from '@infra/storage/StorageService';
import { useSaveStore } from './saveStore';

export interface PersistenceOptions {
  /** Espera antes de guardar tras un cambio de configuración (DATA-MODEL §4.4). */
  debounceMs?: number;
  /** Documento/ventana donde engancharse para guardar al ocultar la app. */
  doc?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>;
  win?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
}

export interface Persistence {
  /** Guarda ya, sin esperar. */
  flush: () => void;
  /** Reinicio de progreso: escribe el estado actual y elimina copias antiguas. */
  replaceAll: () => void;
  dispose: () => void;
}

/**
 * Conecta `StorageService` con la store: hidrata al arrancar y escribe cuando cambia el
 * guardado — con *debounce* para ajustes, al instante al terminar una actividad y al ocultar la
 * app (`visibilitychange`/`pagehide`).
 */
export function setupPersistence(
  storage: StorageService,
  options: PersistenceOptions = {},
): Persistence {
  const { debounceMs = 500 } = options;
  const doc = options.doc ?? (typeof document === 'undefined' ? undefined : document);
  const win = options.win ?? (typeof window === 'undefined' ? undefined : window);
  const store = useSaveStore;

  const loaded = storage.load();
  store.getState().hydrate(loaded);

  let timer: ReturnType<typeof setTimeout> | undefined;
  // Tras migrar, se reescribe ya en la versión actual (el sobre anterior queda como backup).
  let dirty = loaded.status === 'migrated';

  const flush = (): void => {
    clearTimeout(timer);
    timer = undefined;
    if (!dirty) return;
    dirty = false;
    storage.save(store.getState().save);
    store.getState().setStorageMode(storage.mode);
  };

  if (dirty) flush();

  const unsubscribe = store.subscribe((state, prev) => {
    if (state.save === prev.save) return;
    if (state.resetCount !== prev.resetCount) {
      replaceAll();
      return;
    }
    dirty = true;
    if (state.urgent !== prev.urgent) {
      flush();
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(flush, debounceMs);
  });

  const replaceAll = (): void => {
    clearTimeout(timer);
    dirty = false;
    storage.replace(store.getState().save);
    store.getState().setStorageMode(storage.mode);
  };

  const onVisibility = (): void => {
    if (doc?.visibilityState === 'hidden') flush();
  };
  doc?.addEventListener('visibilitychange', onVisibility);
  win?.addEventListener('pagehide', flush);

  return {
    flush,
    replaceAll,
    dispose: () => {
      clearTimeout(timer);
      unsubscribe();
      doc?.removeEventListener('visibilitychange', onVisibility);
      win?.removeEventListener('pagehide', flush);
    },
  };
}
