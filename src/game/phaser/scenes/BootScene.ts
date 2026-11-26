import * as Phaser from 'phaser';
import { palette } from '@shared/tokens';
import type { GameServices } from '../../services';
import { SCENE_KEYS } from './keys';

/** Primera escena: configura la cámara y pasa a la precarga. No carga recursos. */
export class BootScene extends Phaser.Scene {
  constructor(private readonly services: GameServices) {
    super(SCENE_KEYS.boot);
  }

  create(): void {
    this.cameras.main.setBackgroundColor(palette.joy);
    this.services.bus.emit('scene:ready', { key: SCENE_KEYS.boot });
    this.scene.start(SCENE_KEYS.preload);
  }
}
