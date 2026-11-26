import type { Animal } from '@content/schema';
import {
  DEFAULT_GUESS_CONFIG,
  answer,
  currentQuestion,
  generateGuessRound,
  isComplete,
  startSession,
  summarize,
  type GuessConfig,
  type GuessSession,
  type Rng,
} from '@domain/index';
import type { AudioManager } from '@infra/audio/AudioManager';
import type { PlayResult } from '@infra/audio/types';
import { AUDIO_PRIORITY } from '@shared/audio';
import type { GameEventBus } from '../EventBus';
import { TAP_LOCK_MS } from './ExploreController';
import { isAborted, wait } from './scheduler';

export interface GuessView {
  /** Muestra una pregunta: crea las tarjetas de las opciones (sin nombres) y el progreso. */
  showQuestion: (q: { index: number; total: number; optionIds: readonly string[] }) => void;
  /** Animación de la opción pulsada, incorrecta: movimiento suave, sin castigo. */
  wobble: (id: string) => void;
  /** Atenúa una opción incorrecta ya probada. */
  dim: (id: string) => void;
  /** La respuesta correcta brilla y late (ayuda tras el 2.º intento). */
  glow: (id: string) => void;
  /** Celebración de la opción correcta. */
  celebrate: (id: string) => void;
  /** Estado «sonando» de la pista. */
  setPromptPlaying: (playing: boolean) => void;
  showComplete: () => void;
}

export interface GuessDeps {
  animals: readonly Animal[];
  audio: AudioManager;
  bus: GameEventBus;
  view: GuessView;
  rng: Rng;
  config?: GuessConfig;
  now?: () => number;
  /** Pausa tras la celebración cuando no hay audio que esperar. */
  settleMs?: number;
}

/** Intentos incorrectos tras los que la respuesta correcta empieza a brillar (GDD §4.2). */
export const HINT_AFTER_WRONG = 2;
const DEFAULT_SETTLE_MS = 700;
const AUDIO_GRACE_MS = 1500;

/**
 * Lógica de «¿Quién hace ese sonido?». La pista es SOLO la onomatopeya grabada: nunca se
 * muestra ni se dice el nombre antes de acertar. Sin temporizadores obligatorios ni penalizaciones:
 * un reto termina siempre en acierto.
 */
export class GuessController {
  private session: GuessSession;
  private busy = false;
  private lockedUntil = 0;
  private abort = new AbortController();
  private disposed = false;

  /** Método: evita que TS dé por fijo el valor tras un `await` (dispose puede ocurrir en medio). */
  private isDead(): boolean {
    return this.disposed;
  }

  private readonly now: () => number;
  private readonly config: GuessConfig;

  constructor(private readonly deps: GuessDeps) {
    this.now = deps.now ?? Date.now;
    this.config = deps.config ?? DEFAULT_GUESS_CONFIG;
    this.session = this.newSession();
  }

  private newSession(): GuessSession {
    return startSession(generateGuessRound(this.deps.animals, this.deps.rng, this.config));
  }

  get summary() {
    return summarize(this.session);
  }

  start(): void {
    this.present();
  }

  restart(): void {
    this.abort.abort();
    this.abort = new AbortController();
    this.busy = false;
    this.session = this.newSession();
    this.present();
  }

  /** Vuelve a reproducir la pista (sin límite). */
  async repeat(): Promise<void> {
    if (this.disposed || this.busy) return;
    const q = currentQuestion(this.session);
    if (q) await this.playPrompt(q.targetId);
  }

  async select(optionId: string): Promise<void> {
    if (this.disposed || this.busy) return;
    const t = this.now();
    if (t < this.lockedUntil) return;
    const q = currentQuestion(this.session);
    if (!q) return;

    const result = answer(this.session, optionId);
    if (result.outcome === 'ignored') return;
    this.lockedUntil = t + TAP_LOCK_MS;
    const { view, bus } = this.deps;
    const index = this.session.index;
    this.session = result.session;
    const total = this.session.questions.length;

    bus.emit('guess:answer', {
      index,
      total,
      targetId: q.targetId,
      chosenId: optionId,
      correct: result.outcome === 'correct',
      firstTry: result.firstTry,
      wrongAttempts: result.wrongAttempts,
    });

    if (result.outcome === 'wrong') {
      view.wobble(optionId);
      view.dim(optionId);
      if (result.wrongAttempts >= HINT_AFTER_WRONG) view.glow(q.targetId);
      // Ayuda amable: se vuelve a escuchar la pista, sin ningún sonido de error.
      await this.playPrompt(q.targetId);
      return;
    }

    // Se ocupa el controlador ya, de forma síncrona; la celebración sigue en segundo plano.
    this.busy = true;
    void this.celebrate(q.targetId);
  }

  dispose(): void {
    this.disposed = true;
    this.abort.abort();
  }

  private present(): void {
    const q = currentQuestion(this.session);
    if (!q) return;
    const total = this.session.questions.length;
    this.deps.view.showQuestion({ index: this.session.index, total, optionIds: q.optionIds });
    this.deps.bus.emit('guess:question', { index: this.session.index, total });
    void this.playPrompt(q.targetId);
  }

  private async playPrompt(animalId: string): Promise<void> {
    const animal = this.deps.animals.find((a) => a.id === animalId);
    if (!animal) return;
    const result = await this.deps.audio.play(animal.assets.sound, {
      priority: AUDIO_PRIORITY.high,
    });
    if (this.isDead() || result.status !== 'played') return;
    this.deps.view.setPromptPlaying(true);
    void result.done.then(() => {
      if (!this.isDead()) this.deps.view.setPromptPlaying(false);
    });
  }

  private async celebrate(targetId: string): Promise<void> {
    const { view, bus, audio } = this.deps;
    const signal = this.abort.signal;
    view.celebrate(targetId);
    const animal = this.deps.animals.find((a) => a.id === targetId);

    // «¡Es la vaca! ¡Muuu!»: onomatopeya y después el nombre, ambos grabados.
    if (animal) {
      for (const key of [animal.assets.sound, animal.assets.nameVoice]) {
        const result = await audio.play(key, { priority: AUDIO_PRIORITY.high });
        if (isAborted(signal)) return;
        await this.untilDone(result, signal);
        if (isAborted(signal)) return;
      }
    }
    if (!(await wait(this.deps.settleMs ?? DEFAULT_SETTLE_MS, signal))) return;

    this.busy = false;
    if (isComplete(this.session)) {
      view.showComplete();
      bus.emit('guess:complete', { summary: summarize(this.session) });
    } else {
      this.present();
    }
  }

  private async untilDone(result: PlayResult, signal: AbortSignal): Promise<void> {
    if (result.status !== 'played') return;
    await Promise.race([result.done, wait(result.durationMs + AUDIO_GRACE_MS, signal)]);
  }
}
