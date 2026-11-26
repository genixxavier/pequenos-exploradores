import { GameManager } from './gameManager';
import { phaserFactory } from './phaserFactory';

/** Manager único de la aplicación: un solo motor Phaser vivo a la vez. */
export const appGameManager = new GameManager(phaserFactory);
