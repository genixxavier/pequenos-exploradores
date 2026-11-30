import type { AudioManager } from '@infra/audio/AudioManager';
import { AUDIO_PRIORITY } from '@shared/audio';
import type { GameEventBus } from '../EventBus';
import type { ActivityItem } from './content';

/** Bloqueo tras un toque válido (AGENTS §8). */
export const TAP_LOCK_MS = 400;

export interface ExploreView {
  /** Animación del animal pulsado. */
  bounce: (itemId: string) => void;
  /** Marca visual «sonando» (alternativa visual al sonido). */
  setPlaying: (itemId: string, playing: boolean) => void;
  /** El archivo de audio no existe o no se pudo reproducir. */
  markMissing: (itemId: string) => void;
}

export interface ExploreDeps {
  items: readonly ActivityItem[];
  audio: AudioManager;
  bus: GameEventBus;
  view: ExploreView;
  now?: () => number;
  /** Instrucción grabada al entrar (se corta si el niño toca algo). */
  introKey?: string;
}

/** Lógica de «Conoce …» (animales o frutas): tocar → grabación del elemento + animación. Sin Phaser. */
export class ExploreController {
  private lockedUntil = 0;
  private disposed = false;

  /** Método: evita que TS dé por fijo el valor tras un `await` (dispose puede ocurrir en medio). */
  private isDead(): boolean {
    return this.disposed;
  }

  private readonly now: () => number;

  constructor(private readonly deps: ExploreDeps) {
    this.now = deps.now ?? Date.now;
  }

  /** Reproduce la instrucción de la actividad (prioridad normal: un toque la interrumpe). */
  start(): void {
    const { introKey, audio } = this.deps;
    // Sin gesto previo no se intenta sonar (no se crea el AudioContext antes de tiempo).
    if (introKey && audio.state === 'unlocked')
      void audio.play(introKey, { priority: AUDIO_PRIORITY.normal }).then((r) => {
        if (this.isDead() && r.status === 'played') audio.stop(r.id, 0);
      });
  }

  async tap(itemId: string): Promise<void> {
    if (this.disposed) return;
    const item = this.deps.items.find((a) => a.id === itemId);
    if (!item) return;
    const t = this.now();
    if (t < this.lockedUntil) return;
    this.lockedUntil = t + TAP_LOCK_MS;

    const { audio, view, bus } = this.deps;
    view.bounce(itemId);
    const result = await audio.play(item.exploreKey, { priority: AUDIO_PRIORITY.normal });
    if (this.isDead()) {
      // La pantalla se cerró mientras cargaba: esa voz no debe sonar ni pisar a la siguiente.
      if (result.status === 'played') audio.stop(result.id, 0);
      return;
    }
    bus.emit('explore:tap', { itemId, audio: result.status });

    if (result.status === 'played') {
      view.setPlaying(itemId, true);
      void result.done.then(() => {
        if (!this.isDead()) view.setPlaying(itemId, false);
      });
    } else if (result.status === 'missing' || result.status === 'error') {
      view.markMissing(itemId);
    }
  }

  dispose(): void {
    this.disposed = true;
  }
}
