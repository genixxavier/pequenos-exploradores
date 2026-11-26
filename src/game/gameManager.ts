/**
 * Garantiza como máximo UNA instancia del motor a la vez.
 *
 * Las operaciones mount/unmount se serializan en una cola: una nueva instancia no se crea
 * hasta que la anterior terminó de destruirse (Phaser destruye de forma asíncrona).
 * Esto cubre React.StrictMode (mount → unmount → mount) y la navegación rápida entre rutas.
 */
import type { GameActivity } from './services';

export interface GameLike {
  /** Resuelve cuando el motor y su canvas ya fueron liberados. */
  destroy: () => Promise<void>;
  /** Cambia el tamaño del lienzo (solo en actividades fluidas). */
  resize?: (width: number, height: number) => void;
}

/** Opciones de montaje: qué actividad abre el motor tras la precarga. */
export interface MountOptions {
  activity?: GameActivity;
  /** Tamaño lógico (px sin transformar) del contenedor; el lienzo de las actividades lo ocupa. */
  size?: { width: number; height: number };
}

export type GameFactory = (parent: HTMLElement, options?: MountOptions) => Promise<GameLike>;

export class GameManager {
  private instance: GameLike | null = null;
  private queue: Promise<void> = Promise.resolve();
  private created = 0;

  constructor(private readonly factory: GameFactory) {}

  /** Instancias vivas ahora mismo (0 o 1). */
  get activeCount(): number {
    return this.instance ? 1 : 0;
  }

  /** Total de instancias creadas durante la vida del manager. */
  get createdCount(): number {
    return this.created;
  }

  mount(parent: HTMLElement, options?: MountOptions): Promise<void> {
    return this.enqueue(async () => {
      if (this.instance) return;
      const game = await this.factory(parent, options);
      this.created += 1;
      this.instance = game;
    });
  }

  /** Notifica el nuevo tamaño del contenedor a la instancia viva, si la hay. */
  resize(width: number, height: number): void {
    this.instance?.resize?.(width, height);
  }

  unmount(): Promise<void> {
    return this.enqueue(async () => {
      const game = this.instance;
      if (!game) return;
      this.instance = null;
      await game.destroy();
    });
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const run = this.queue.then(task);
    this.queue = run.catch(() => undefined);
    return run;
  }
}
