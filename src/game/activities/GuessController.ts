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
import type { ActivityItem } from './content';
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
  items: readonly ActivityItem[];
  audio: AudioManager;
  bus: GameEventBus;
  view: GuessView;
  rng: Rng;
  config?: GuessConfig;
  now?: () => number;
  /** Pausa tras la celebración cuando no hay audio que esperar. */
  settleMs?: number;
  /** Voces grabadas de acompañamiento (todas opcionales). */
  cues?: GuessCues;
}

export interface GuessCues {
  /** Instrucción al empezar la partida, antes de la primera pista. */
  intro?: string;
  /** «¡Correcto!» antes del refuerzo del elemento. */
  correct?: string;
  /** Tras el 1.er fallo: «Escucha otra vez», y se repite la pista. */
  listenAgain?: string;
  /** Tras el 2.º fallo en adelante: «Inténtalo de nuevo», y se repite la pista. */
  retry?: string;
}

/** Intentos incorrectos tras los que la respuesta correcta empieza a brillar (GDD §4.2). */
export const HINT_AFTER_WRONG = 2;
const DEFAULT_SETTLE_MS = 700;
const AUDIO_GRACE_MS = 1500;

/**
 * Lógica común de «adivina» (animales y frutas): el contenido llega como `ActivityItem`. En
 * animales la pista es SOLO la onomatopeya grabada y el nombre no se muestra ni se dice antes de
 * acertar; en frutas es la narración grabada «Encuentra el …». Sin temporizadores obligatorios ni penalizaciones:
 * un reto termina siempre en acierto.
 */
export class GuessController {
  private session: GuessSession;
  private busy = false;
  private lockedUntil = 0;
  private abort = new AbortController();
  private disposed = false;
  /** El niño (o el flujo) ya pidió la pista de esta pregunta. */
  private promptRequested = false;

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
    return startSession(
      generateGuessRound(
        this.deps.items.map((i) => ({ id: i.id, group: i.group })),
        this.deps.rng,
        this.config,
      ),
    );
  }

  get summary() {
    return summarize(this.session);
  }

  start(): void {
    this.present(true);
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

  select(optionId: string): Promise<void> {
    this.choose(optionId);
    return Promise.resolve();
  }

  /** Cuerpo síncrono de `select`: el estado cambia en el mismo instante del toque. */
  private choose(optionId: string): void {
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
      // Ayuda amable (sin ningún sonido de error): «escucha otra vez» / «inténtalo de nuevo» y la pista.
      const cues = this.deps.cues;
      void this.cueThenPrompt(
        result.wrongAttempts === 1 ? cues?.listenAgain : (cues?.retry ?? cues?.listenAgain),
        q.targetId,
      );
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

  private present(withIntro = false): void {
    const q = currentQuestion(this.session);
    if (!q) return;
    const total = this.session.questions.length;
    this.promptRequested = false;
    this.deps.view.showQuestion({ index: this.session.index, total, optionIds: q.optionIds });
    this.deps.bus.emit('guess:question', { index: this.session.index, total });
    // La instrucción solo suena si el audio ya está desbloqueado (hubo un gesto).
    if (withIntro && this.deps.cues?.intro && this.deps.audio.state === 'unlocked')
      void this.introThenPrompt(q.targetId);
    else void this.playPrompt(q.targetId);
  }

  /** Instrucción y después la pista; si el niño pide la pista antes, no se repite. */
  private async introThenPrompt(targetId: string): Promise<void> {
    const signal = this.abort.signal;
    const intro = this.deps.cues?.intro;
    if (intro) {
      const result = await this.deps.audio.play(intro, { priority: AUDIO_PRIORITY.normal });
      if (this.discardIfStale(result, signal)) return;
      await this.untilDone(result, signal);
      if (isAborted(signal) || this.promptRequested) return;
    }
    await this.playPrompt(targetId);
  }

  /** Voz de apoyo y, a continuación, la pista otra vez (sin bloquear nuevos toques). */
  private async cueThenPrompt(cue: string | undefined, targetId: string): Promise<void> {
    const signal = this.abort.signal;
    if (cue) {
      const result = await this.deps.audio.play(cue, { priority: AUDIO_PRIORITY.high });
      if (this.discardIfStale(result, signal)) return;
      await this.untilDone(result, signal);
      if (isAborted(signal)) return;
    }
    await this.playPrompt(targetId);
  }

  /**
   * Si la pantalla se cerró (o se reinició la partida) mientras la voz se cargaba, esa voz ya ha
   * empezado: se corta. Si no, saldría después de salir y bloquearía el sonido de la pantalla
   * siguiente (las voces de menor prioridad se rechazan).
   */
  private discardIfStale(result: PlayResult, signal: AbortSignal): boolean {
    if (!isAborted(signal) && !this.isDead()) return false;
    if (result.status === 'played') this.deps.audio.stop(result.id, 0);
    return true;
  }

  private async playPrompt(itemId: string): Promise<void> {
    this.promptRequested = true;
    const item = this.deps.items.find((a) => a.id === itemId);
    if (!item) return;
    const result = await this.deps.audio.play(item.promptKey, {
      priority: AUDIO_PRIORITY.high,
    });
    if (this.discardIfStale(result, this.abort.signal)) return;
    if (result.status !== 'played') return;
    this.deps.view.setPromptPlaying(true);
    void result.done.then(() => {
      if (!this.isDead()) this.deps.view.setPromptPlaying(false);
    });
  }

  private async celebrate(targetId: string): Promise<void> {
    const { view, bus, audio } = this.deps;
    const signal = this.abort.signal;
    view.celebrate(targetId);
    const item = this.deps.items.find((a) => a.id === targetId);

    // Feedback positivo con grabaciones existentes (animales: onomatopeya y nombre; frutas: nombre).
    if (item) {
      const keys = [
        ...(this.deps.cues?.correct ? [this.deps.cues.correct] : []),
        ...item.rewardKeys,
      ];
      for (const key of keys) {
        const result = await audio.play(key, { priority: AUDIO_PRIORITY.high });
        if (this.discardIfStale(result, signal)) return;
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
