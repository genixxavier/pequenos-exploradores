import {
  DEFAULT_MEMORY_PAIRS,
  dealMemory,
  flip,
  isMemoryComplete,
  memoryPairs,
  resolve,
  summarizeMemory,
  type MemoryState,
  type Rng,
} from '@domain/index';
import type { AudioManager } from '@infra/audio/AudioManager';
import { AUDIO_PRIORITY } from '@shared/audio';
import type { GameEventBus } from '../EventBus';
import type { ActivityItem } from './content';
import { wait } from './scheduler';

export interface MemoryView {
  /** Muestra una partida nueva (todas las cartas boca abajo). */
  deal: (cards: readonly { index: number; itemId: string }[]) => void;
  reveal: (index: number) => void;
  hide: (indices: readonly number[]) => void;
  /** Pareja encontrada: las cartas se quedan boca arriba y celebran. */
  match: (indices: readonly number[]) => void;
  showComplete: () => void;
}

export interface MemoryDeps {
  items: readonly ActivityItem[];
  audio: AudioManager;
  bus: GameEventBus;
  view: MemoryView;
  rng: Rng;
  pairs?: number;
  /** Cuánto se ven dos cartas distintas antes de taparse. */
  mismatchMs?: number;
  /** Cuánto se ve una pareja antes de resolverse (celebración corta). */
  matchMs?: number;
  /** Pausa tras la última pareja antes de mostrar el final. */
  finishMs?: number;
  /** Instrucción grabada al entrar (se corta si el niño descubre una carta). */
  introKey?: string;
}

export const MISMATCH_MS = 1100;
export const MATCH_MS = 600;
export const FINISH_MS = 900;

/**
 * Orquesta «memoria»: dominio (estado) + audio + tiempos. La COMPARACIÓN bloquea todas las
 * entradas: el estado queda `locked` en el mismo instante síncrono en que se descubre la segunda
 * carta, así que ningún toque posterior —por rápido que sea— puede colarse antes de `resolve`.
 * Sin temporizadores obligatorios para el niño: las esperas son solo la duración visible de la
 * comparación.
 */
export class MemoryController {
  private state: MemoryState;
  private abort = new AbortController();
  private disposed = false;

  constructor(private readonly deps: MemoryDeps) {
    this.state = this.deal();
  }

  private deal(): MemoryState {
    return dealMemory(
      this.deps.items.map((i) => ({ id: i.id, group: i.group })),
      this.deps.rng,
      this.deps.pairs ?? DEFAULT_MEMORY_PAIRS,
    );
  }

  get snapshot(): MemoryState {
    return this.state;
  }

  start(): void {
    this.present();
    const { introKey, audio } = this.deps;
    // Sin gesto previo no se intenta sonar (no se crea el AudioContext antes de tiempo).
    if (introKey && audio.state === 'unlocked')
      void audio.play(introKey, { priority: AUDIO_PRIORITY.normal }).then((r) => {
        if (this.disposed && r.status === 'played') audio.stop(r.id, 0);
      });
  }

  restart(): void {
    this.abort.abort();
    this.abort = new AbortController();
    this.state = this.deal();
    this.present();
  }

  dispose(): void {
    this.disposed = true;
    this.abort.abort();
  }

  /** Toque sobre una carta. Síncrono respecto al estado: nunca hay una ventana de carrera. */
  select(index: number): void {
    if (this.disposed) return;
    const { state, outcome } = flip(this.state, index);
    if (outcome === 'ignored') return;
    this.state = state;

    const card = state.cards[index];
    this.deps.view.reveal(index);
    if (card) this.playReveal(card.itemId);

    if (outcome === 'second') void this.compare(this.abort.signal);
  }

  private present(): void {
    this.deps.view.deal(this.state.cards);
    this.emitProgress();
  }

  /** Reproduce la grabación del elemento al descubrir su carta (una voz a la vez). */
  private playReveal(itemId: string): void {
    const item = this.deps.items.find((i) => i.id === itemId);
    if (!item) return;
    void this.deps.audio.play(item.exploreKey, { priority: AUDIO_PRIORITY.normal }).then((r) => {
      if (this.disposed && r.status === 'played') this.deps.audio.stop(r.id, 0);
    });
  }

  private async compare(signal: AbortSignal): Promise<void> {
    const [a, b] = this.state.faceUp;
    const sameItem =
      a !== undefined &&
      b !== undefined &&
      this.state.cards[a]?.itemId === this.state.cards[b]?.itemId;
    const ms = sameItem ? (this.deps.matchMs ?? MATCH_MS) : (this.deps.mismatchMs ?? MISMATCH_MS);
    if (!(await wait(ms, signal))) return;

    const resolved = resolve(this.state);
    this.state = resolved.state;
    if (resolved.matched === true) this.deps.view.match(resolved.pair);
    else if (resolved.matched === false) this.deps.view.hide(resolved.pair);
    this.emitProgress();

    if (isMemoryComplete(this.state)) {
      // El estado se bloquea hasta mostrar el final: no se aceptan más toques.
      this.state = { ...this.state, locked: true };
      if (!(await wait(this.deps.finishMs ?? FINISH_MS, signal))) return;
      this.deps.view.showComplete();
      this.deps.bus.emit('memory:complete', { summary: summarizeMemory(this.state) });
    }
  }

  private emitProgress(): void {
    this.deps.bus.emit('memory:progress', {
      matched: this.state.matched.length / 2,
      pairs: memoryPairs(this.state),
      failed: this.state.failedAttempts,
    });
  }
}
