import type { Catalog } from '@content/catalog';
import type { AudioManager } from '@infra/audio/AudioManager';
import type { Rng } from '@domain/index';
import type { GameEventBus } from './EventBus';

/** Dependencias inyectadas en las escenas (nada de singletons ocultos dentro de Phaser). */
export interface GameServices {
  audio: AudioManager;
  bus: GameEventBus;
  catalog: Catalog;
  /** Claves a precargar; por defecto, todas las registradas. */
  preloadKeys?: readonly string[];
  /** Actividad que se abre tras la precarga; por defecto, la escena base de verificación. */
  activity?: GameActivity;
  /** Aleatoriedad inyectada (por defecto `Math.random`). */
  rng?: Rng;
  /** ¿El usuario pidió reducir el movimiento? */
  reducedMotion?: () => boolean;
}

export type GameActivity =
  | 'animals-explore'
  | 'animals-guess'
  | 'fruits-explore'
  | 'fruits-guess'
  | 'animals-memory'
  | 'fruits-memory';
