import * as Phaser from 'phaser';
import { GAME_SIZE } from '@shared/tokens';
import type { GameLike } from '../gameManager';
import type { GameServices } from '../services';
import { BootScene } from './scenes/BootScene';
import { AnimalsExploreScene } from './scenes/AnimalsExploreScene';
import { AnimalsGuessScene } from './scenes/AnimalsGuessScene';
import { FruitsExploreScene } from './scenes/FruitsExploreScene';
import { FruitsGuessScene } from './scenes/FruitsGuessScene';
import { AnimalsMemoryScene } from './scenes/AnimalsMemoryScene';
import { FruitsMemoryScene } from './scenes/FruitsMemoryScene';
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
      new FruitsExploreScene(services),
      new FruitsGuessScene(services),
      new AnimalsMemoryScene(services),
      new FruitsMemoryScene(services),
    ],
  });

  return {
    resize: (width, height) => {
      if (!fluid || width <= 0 || height <= 0) return;
      const w = Math.round(width);
      const h = Math.round(height);
      // Mismo tamaño: no se reconstruye la escena (el observador avisa también al empezar y un
      // toque justo en ese momento caería sobre objetos recién destruidos).
      if (w === game.scale.width && h === game.scale.height) return;
      game.scale.resize(w, h);
    },
    destroy: () =>
      new Promise<void>((resolve) => {
        // OJO: el audio NO se corta aquí. La destrucción es asíncrona y para entonces la pantalla
        // siguiente (p. ej. Resultados) puede haber empezado ya su felicitación; el corte se hace
        // de forma síncrona al desmontar `PhaserGame`.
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
