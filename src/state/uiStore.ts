import { create } from 'zustand';

import type { GuessSummary } from '@domain/index';

export interface UiState {
  /** Clave de la escena de Phaser activa; null si no hay juego montado. */
  activeScene: string | null;
  setActiveScene: (key: string | null) => void;
  /** Estado de la precarga de recursos del motor. */
  preload: 'idle' | 'loading' | 'done';
  setPreload: (state: 'idle' | 'loading' | 'done') => void;
  /** Recursos de audio que no se pudieron cargar en la última precarga. */
  preloadMissing: number;
  setPreloadMissing: (count: number) => void;
  /** Resultado de la última partida de «¿Quién hace ese sonido?» (solo en memoria). */
  lastGuessSummary: GuessSummary | null;
  setLastGuessSummary: (summary: GuessSummary | null) => void;
  /** Modal de configuración abierto. */
  settingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  activeScene: null,
  setActiveScene: (key) => {
    set({ activeScene: key });
  },
  preload: 'idle',
  setPreload: (preload) => {
    set({ preload });
  },
  preloadMissing: 0,
  setPreloadMissing: (preloadMissing) => {
    set({ preloadMissing });
  },
  lastGuessSummary: null,
  setLastGuessSummary: (lastGuessSummary) => {
    set({ lastGuessSummary });
  },
  settingsOpen: false,
  openSettings: () => {
    set({ settingsOpen: true });
  },
  closeSettings: () => {
    set({ settingsOpen: false });
  },
}));
