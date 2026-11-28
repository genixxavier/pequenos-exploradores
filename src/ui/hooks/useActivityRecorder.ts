import { useEffect } from 'react';
import { eventBus } from '@game/EventBus';
import type { GameActivity } from '@game/services';
import { useSaveStore } from '@state/saveStore';

/**
 * Traduce los eventos de la escena activa en cambios del guardado. La escena no conoce la
 * persistencia: solo emite eventos (ARCHITECTURE §9). Se guarda al terminar una partida y al
 * salir de «explora» tras haber tocado algo; los descubrimientos se guardan con *debounce*.
 */
export function useActivityRecorder(activity: GameActivity): void {
  useEffect(() => {
    const world = activity.startsWith('fruits') ? 'fruits' : 'animals';
    const offs: (() => void)[] = [];
    let touched = false;

    if (activity.endsWith('-explore')) {
      offs.push(
        eventBus.on('explore:tap', ({ itemId }) => {
          touched = true;
          useSaveStore.getState().discover(world, itemId);
        }),
      );
    } else if (activity.endsWith('-memory')) {
      offs.push(
        eventBus.on('memory:complete', ({ summary }) => {
          useSaveStore
            .getState()
            .finishMemory(activity as 'animals-memory' | 'fruits-memory', summary);
        }),
      );
    } else {
      offs.push(
        eventBus.on('guess:complete', ({ summary }) => {
          useSaveStore
            .getState()
            .finishGuess(activity as 'animals-guess' | 'fruits-guess', summary);
        }),
      );
    }
    return () => {
      for (const off of offs) off();
      if (touched)
        useSaveStore.getState().finishExplore(activity as 'animals-explore' | 'fruits-explore');
    };
  }, [activity]);
}
