import * as Phaser from 'phaser';
import { GAME_SIZE } from '@shared/tokens';
import type { GameLike } from '../gameManager';
import type { GameServices } from '../services';
import { BootScene } from './scenes/BootScene';
import { AnimalsExploreScene } from './scenes/AnimalsExploreScene';
import { AnimalsGuessScene } from './scenes/AnimalsGuessScene';
import { MainScene } from './scenes/MainScene';
import { PreloadScene } from './scenes/PreloadScene';

const DESTROY_TIMEOUT_MS = 1000;

/**
 * Crea la instancia de Phaser. El audio de Phaser está desactivado (`noAudio`): todo el sonido
 * pasa por el AudioManager de la app, con un único AudioContext.
 */
export function createPhaserGame(
  parent: HTMLElement,
  services: GameServices,
  size: { width: number; height: number } = GAME_SIZE,
): GameLike {
  // Las actividades ocupan el área que les deja la UI y reorganizan su contenido en vertical u
  // horizontal. No usan Scale.RESIZE: leería el tamaño ya escalado por el Stage (doble escala);
  // la UI les pasa el tamaño lógico. La escena de verificación mantiene el lienzo fijo 1280×720.
  const fluid = services.activity !== undefined;
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    transparent: fluid,
    width: fluid ? Math.max(1, Math.round(size.width)) : GAME_SIZE.width,
    height: fluid ? Math.max(1, Math.round(size.height)) : GAME_SIZE.height,
    banner: false,
    audio: { noAudio: true },
    disableContextMenu: true,
    scale: fluid
      ? { mode: Phaser.Scale.NONE }
      : { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 1 },
    scene: [
      new BootScene(services),
      new PreloadScene(services),
      new MainScene(services),
      new AnimalsExploreScene(services),
      new AnimalsGuessScene(services),
    ],
  });

  return {
    resize: (width, height) => {
      if (fluid && width > 0 && height > 0)
        game.scale.resize(Math.round(width), Math.round(height));
    },
    destroy: () =>
      new Promise<void>((resolve) => {
        // Los sonidos que lanzó esta sesión no deben sobrevivir al motor.
        services.audio.stopAll(0);
        // Phaser destruye en el siguiente frame; si la pestaña está oculta puede no llegar.
        const timer = setTimeout(resolve, DESTROY_TIMEOUT_MS);
        game.events.once(Phaser.Core.Events.DESTROY, () => {
          clearTimeout(timer);
          services.bus.emit('game:destroyed', undefined);
          resolve();
        });
        game.destroy(true, false);
      }),
  };
}
