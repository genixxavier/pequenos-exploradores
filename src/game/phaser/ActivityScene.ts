import * as Phaser from 'phaser';
import type { TargetRect } from '../EventBus';
import type { GameServices } from '../services';

/**
 * Base de las escenas de actividad: se reconstruyen al cambiar el tamaño del lienzo
 * (móvil/tablet/escritorio, vertical u horizontal) y liberan todo al cerrarse.
 */
export abstract class ActivityScene extends Phaser.Scene {
  protected alive = false;
  private readonly cleanups: (() => void)[] = [];

  constructor(
    key: string,
    protected readonly services: GameServices,
  ) {
    super(key);
  }

  /** Dibuja la escena con el tamaño actual (`this.scale.width/height`). Debe ser idempotente. */
  protected abstract build(): void;
  protected abstract onReady(): void;
  protected abstract onShutdown(): void;

  protected get reducedMotion(): boolean {
    return this.services.reducedMotion?.() ?? false;
  }

  protected onCleanup(fn: () => void): void {
    this.cleanups.push(fn);
  }

  protected publishTargets(targets: TargetRect[]): void {
    this.services.bus.emit('layout:targets', { targets });
  }

  create(): void {
    this.alive = true;
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    this.build();
    const onResize = () => {
      if (!this.alive) return;
      this.tweens.killAll();
      this.children.removeAll(true);
      this.build();
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.onCleanup(() => this.scale.off(Phaser.Scale.Events.RESIZE, onResize));
    this.onCleanup(this.services.bus.on('host:unmount', this.cleanup));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, this.cleanup);
    this.onReady();
    this.services.bus.emit('scene:ready', { key: this.scene.key });
  }

  private readonly cleanup = (): void => {
    if (!this.alive) return;
    this.alive = false;
    this.onShutdown();
    for (const fn of this.cleanups.splice(0)) fn();
  };
}
