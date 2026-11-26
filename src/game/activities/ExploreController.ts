import type { Animal } from '@content/schema';
import type { AudioManager } from '@infra/audio/AudioManager';
import { AUDIO_PRIORITY } from '@shared/audio';
import type { GameEventBus } from '../EventBus';

/** Bloqueo tras un toque válido (AGENTS §8). */
export const TAP_LOCK_MS = 400;

export interface ExploreView {
  /** Animación del animal pulsado. */
  bounce: (animalId: string) => void;
  /** Marca visual «sonando» (alternativa visual al sonido). */
  setPlaying: (animalId: string, playing: boolean) => void;
  /** El archivo de audio no existe o no se pudo reproducir. */
  markMissing: (animalId: string) => void;
}

export interface ExploreDeps {
  animals: readonly Animal[];
  audio: AudioManager;
  bus: GameEventBus;
  view: ExploreView;
  now?: () => number;
}

/** Lógica de «Conoce a los animales»: tocar → onomatopeya grabada + animación. Sin Phaser. */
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

  async tap(animalId: string): Promise<void> {
    if (this.disposed) return;
    const animal = this.deps.animals.find((a) => a.id === animalId);
    if (!animal) return;
    const t = this.now();
    if (t < this.lockedUntil) return;
    this.lockedUntil = t + TAP_LOCK_MS;

    const { audio, view, bus } = this.deps;
    view.bounce(animalId);
    const result = await audio.play(animal.assets.sound, { priority: AUDIO_PRIORITY.normal });
    if (this.isDead()) return;
    bus.emit('explore:tap', { animalId, audio: result.status });

    if (result.status === 'played') {
      view.setPlaying(animalId, true);
      void result.done.then(() => {
        if (!this.isDead()) view.setPlaying(animalId, false);
      });
    } else if (result.status === 'missing' || result.status === 'error') {
      view.markMissing(animalId);
    }
  }

  dispose(): void {
    this.disposed = true;
  }
}
