import * as Phaser from 'phaser';
import { GAME_SIZE, palette } from '@shared/tokens';
import type { GameServices } from '../../services';
import { runPreload } from '../preloadController';
import { SCENE_FOR_ACTIVITY, SCENE_KEYS } from './keys';

const hex = (color: string): number => Number.parseInt(color.slice(1), 16);
const BAR = { width: 640, height: 40 } as const;

/**
 * Precarga el audio a través del AudioManager (no del loader de Phaser: el audio es compartido
 * con la UI de React y vive en un único AudioContext). Muestra una barra sin texto.
 * Cancela la carga si la escena se cierra y nunca avanza tras `shutdown`.
 */
export class PreloadScene extends Phaser.Scene {
  private abort: AbortController | null = null;
  private offProgress: (() => void) | null = null;
  private alive = false;

  constructor(private readonly services: GameServices) {
    super(SCENE_KEYS.preload);
  }

  create(): void {
    this.alive = true;
    const { width, height } = GAME_SIZE;
    this.cameras.main.setBackgroundColor(palette.joy);

    const x = (width - BAR.width) / 2;
    const y = height / 2 - BAR.height / 2;
    this.add
      .rectangle(width / 2, height / 2, BAR.width + 12, BAR.height + 12, hex(palette.ink))
      .setAlpha(0.15);
    const fill = this.add.rectangle(x, y, 1, BAR.height, hex(palette.nature)).setOrigin(0, 0);

    this.offProgress = this.services.bus.on('preload:progress', ({ done, total }) => {
      if (this.alive) fill.width = Math.max(1, (BAR.width * done) / Math.max(1, total));
    });

    const abort = new AbortController();
    this.abort = abort;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup);
    this.services.bus.emit('scene:ready', { key: SCENE_KEYS.preload });

    void runPreload(
      {
        audio: this.services.audio,
        bus: this.services.bus,
        ...(this.services.preloadKeys ? { keys: this.services.preloadKeys } : {}),
      },
      abort.signal,
    ).then((report) => {
      if (this.alive && !report.aborted)
        this.scene.start(
          this.services.activity ? SCENE_FOR_ACTIVITY[this.services.activity] : SCENE_KEYS.main,
        );
    });
  }

  private readonly cleanup = (): void => {
    this.alive = false;
    this.abort?.abort();
    this.abort = null;
    this.offProgress?.();
    this.offProgress = null;
  };
}
