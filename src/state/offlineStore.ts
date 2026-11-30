import { create } from 'zustand';
import type { OfflineManager, OfflineState } from '@infra/pwa';

/**
 * Espejo en Zustand del estado offline y de las actualizaciones. La fuente de verdad del estado
 * offline es el `OfflineManager` (y, en última instancia, la Cache API); esto solo lo refleja para
 * la UI. No se persiste en `localStorage`.
 */
export interface OfflineStore {
  offline: OfflineState | null;
  /** Hay una versión nueva de la app esperando. NUNCA se aplica sola. */
  updateAvailable: boolean;
  setOffline: (state: OfflineState) => void;
  setUpdateAvailable: (value: boolean) => void;
}

export const useOfflineStore = create<OfflineStore>()((set) => ({
  offline: null,
  updateAvailable: false,
  setOffline: (offline) => {
    set({ offline });
  },
  setUpdateAvailable: (updateAvailable) => {
    set({ updateAvailable });
  },
}));

/** Acciones que dependen de los servicios reales (se enganchan en `setupPwa`). */
export interface PwaActions {
  manager: OfflineManager | null;
  applyUpdate: () => void;
}

export const pwaActions: PwaActions = { manager: null, applyUpdate: () => undefined };

/**
 * ¿Es un momento seguro para actualizar? No si hay un juego en pantalla: recargar perdería la
 * partida en curso. (La configuración, donde está el botón, solo se abre fuera de las partidas.)
 */
export function isSafeToUpdate(hash: string, activeScene: string | null): boolean {
  return activeScene === null && !hash.startsWith('#/play') && !hash.startsWith('#/dev');
}
