import { catalog } from '@content/index';
import { appAudio } from '@infra/audio/appAudio';
import { audioKeysForActivity } from './activities/content';
import { eventBus } from './EventBus';
import type { GameFactory } from './gameManager';

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Carga Phaser de forma diferida: no entra en el JS inicial (ARCHITECTURE §15). */
export const phaserFactory: GameFactory = async (parent, options) => {
  const { createPhaserGame } = await import('./phaser/createPhaserGame');
  return createPhaserGame(
    parent,
    {
      audio: appAudio,
      bus: eventBus,
      catalog,
      reducedMotion: prefersReducedMotion,
      ...(options?.activity
        ? {
            activity: options.activity,
            preloadKeys: audioKeysForActivity(catalog, options.activity),
          }
        : {}),
    },
    options?.size,
  );
};
