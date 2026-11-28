import { create } from 'zustand';
import { catalog } from '@content/index';
import {
  RewardsEngine,
  createDefaultSave,
  pruneUnknown,
  updateSettings,
  type GameSave,
  type GuessSummary,
  type LevelId,
  type MemorySummary,
  type RoundResult,
  type Settings,
} from '@domain/index';
import type { LoadResult, LoadStatus, StorageMode } from '@infra/storage/StorageService';
import { today } from '@shared/day';
import { APP_VERSION } from '@shared/version';

type Of<K extends string> = Extract<LevelId, `${string}-${K}`>;

/**
 * ÚNICA fuente de verdad de los datos persistentes: el `GameSave` completo. Ninguna otra
 * store guarda copias de ajustes ni de progreso; la UI y el audio leen de aquí. La persistencia
 * (`persistence.ts`) solo observa este objeto y lo escribe. `lastResult` es de sesión (para la
 * pantalla de resultados) y NO se guarda.
 */
export interface SaveState {
  save: GameSave;
  /** Cómo se cargó el guardado y si se puede escribir (para el aviso a adultos). */
  storage: { status: LoadStatus; mode: StorageMode };
  /** Resultado de la última partida terminada (solo memoria). */
  lastResult: RoundResult | null;
  /** Se incrementa en las acciones que deben guardarse al instante (fin de actividad). */
  urgent: number;
  /** Se incrementa al reiniciar el progreso: se reescribe el guardado y se borran las copias. */
  resetCount: number;

  hydrate: (result: LoadResult) => void;
  setStorageMode: (mode: StorageMode) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  discover: (world: 'animals' | 'fruits', itemId: string) => void;
  finishExplore: (activity: Of<'explore'>) => void;
  finishGuess: (activity: Of<'guess'>, summary: GuessSummary) => void;
  finishMemory: (activity: Of<'memory'>, summary: MemorySummary) => void;
  /** Borra progreso, medallas, estadísticas y sesiones; conserva la configuración. */
  resetProgress: () => void;
}

const engine = new RewardsEngine({
  animals: catalog.animals.length,
  fruits: catalog.fruits.length,
});
/** Motor de recompensas de la app (puro, sin estado). */
export const rewards = engine;

const known = () => ({
  animals: new Set(catalog.animals.map((a) => a.id)),
  fruits: new Set(catalog.fruits.map((f) => f.id)),
});

export const initialSaveState = (): Pick<
  SaveState,
  'save' | 'storage' | 'urgent' | 'resetCount' | 'lastResult'
> => ({
  save: createDefaultSave(today(), APP_VERSION),
  storage: { status: 'new', mode: 'memory' },
  lastResult: null,
  urgent: 0,
  resetCount: 0,
});

export const useSaveStore = create<SaveState>()((set, get) => {
  const commit = (outcome: { save: GameSave; result: RoundResult } | null): void => {
    if (outcome) set({ save: outcome.save, lastResult: outcome.result, urgent: get().urgent + 1 });
  };
  return {
    ...initialSaveState(),

    hydrate: ({ save, status, mode }) => {
      set({ save: pruneUnknown(save, known()), storage: { status, mode } });
    },
    setStorageMode: (mode) => {
      if (get().storage.mode !== mode) set({ storage: { ...get().storage, mode } });
    },
    updateSettings: (patch) => {
      set({ save: updateSettings(get().save, patch, today()) });
    },
    discover: (world, itemId) => {
      const before = get().save;
      const next = engine.discover(before, world, itemId, today());
      if (next !== before) set({ save: next });
    },
    finishExplore: (activity) => {
      commit(engine.finishExplore(get().save, activity, today()));
    },
    finishGuess: (activity, summary) => {
      commit(engine.recordGuess(get().save, activity, summary, today()));
    },
    finishMemory: (activity, summary) => {
      commit(engine.recordMemory(get().save, activity, summary, today()));
    },
    resetProgress: () => {
      const { save } = get();
      const fresh = createDefaultSave(today(), save.appVersion);
      set({
        save: { ...fresh, createdDay: save.createdDay, settings: save.settings },
        lastResult: null,
        resetCount: get().resetCount + 1,
      });
    },
  };
});
