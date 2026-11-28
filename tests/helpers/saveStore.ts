import { initialSaveState, useSaveStore } from '@state/saveStore';

/** Deja la store de guardado como en un primer arranque (sin tocar `localStorage`). */
export const resetSaveStore = (): void => {
  useSaveStore.setState(initialSaveState());
};
