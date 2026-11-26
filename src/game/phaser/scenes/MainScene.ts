import * as Phaser from 'phaser';
import { GAME_SIZE, palette } from '@shared/tokens';
import type { GameServices } from '../../services';
import { SCENE_KEYS } from './keys';

/** Escena base vacía de verificación de infraestructura. No contiene mecánicas de juego. */
export class MainScene extends Phaser.Scene {
  constructor(private readonly services: GameServices) {
    super(SCENE_KEYS.main);
  }

  create(): void {
    this.cameras.main.setBackgroundColor(palette.joy);
    this.add
      .text(GAME_SIZE.width / 2, GAME_SIZE.height / 2, 'Phaser listo', {
        fontFamily: 'sans-serif',
        fontSize: '64px',
        color: palette.ink,
      })
      .setOrigin(0.5);
    this.services.bus.emit('scene:ready', { key: SCENE_KEYS.main });
  }
}
