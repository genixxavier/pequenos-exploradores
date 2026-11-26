import type { AudioCategory, AudioChannel } from '@shared/audio';

export type BackendState = 'suspended' | 'running' | 'closed' | 'interrupted';

/** Audio decodificado, opaco para el AudioManager. */
export interface SoundBuffer {
  readonly duration: number;
}

export interface GainBus {
  setVolume: (value: number) => void;
  dispose: () => void;
}

export interface VoiceHandle {
  /** Detiene con un fundido corto (ms). El callback `onEnded` se llama una sola vez. */
  stop: (fadeMs: number) => void;
}

export interface StartOptions {
  loop: boolean;
  volume: number;
  fadeInMs: number;
}

/**
 * Abstracción del motor de audio. La implementación real usa Web Audio API;
 * las pruebas usan un backend en memoria (tests/helpers/fakeAudioBackend.ts).
 */
export interface AudioBackend {
  readonly state: BackendState;
  /** Crea/reanuda el contexto. Debe llamarse dentro de un gesto del usuario. */
  unlock: () => Promise<void>;
  suspend: () => Promise<void>;
  resume: () => Promise<void>;
  close: () => Promise<void>;
  decode: (data: ArrayBuffer) => Promise<SoundBuffer>;
  createBus: (parent?: GainBus) => GainBus;
  start: (
    buffer: SoundBuffer,
    bus: GainBus,
    options: StartOptions,
    onEnded: () => void,
  ) => VoiceHandle;
  onStateChange: (cb: (state: BackendState) => void) => () => void;
}

export type ManagerState = 'locked' | 'unlocking' | 'unlocked' | 'suspended' | 'disposed';

export type LoadFailureKind = 'missing' | 'network' | 'invalid';

export interface LoadFailure {
  kind: LoadFailureKind;
  url: string;
  detail?: string;
}

export interface PreloadProgress {
  key: string;
  status: 'loaded' | 'missing' | 'failed';
  done: number;
  total: number;
}

export interface PreloadReport {
  requested: number;
  loaded: string[];
  missing: string[];
  failed: string[];
  aborted: boolean;
}

export interface PlayOptions {
  /** Por defecto, la prioridad `normal`. */
  priority?: number;
  /** 0..1, relativo al canal. */
  volume?: number;
  loop?: boolean;
  /** Fundido de entrada en ms (por defecto 0). */
  fadeInMs?: number;
}

export type PlayStatus =
  | 'played'
  | 'unknown'
  | 'disabled'
  | 'locked'
  | 'missing'
  | 'error'
  | 'rejected'
  | 'superseded'
  | 'disposed';

export type EndReason = 'ended' | 'stopped' | 'interrupted';

export type PlayResult =
  | { status: 'played'; id: number; key: string; durationMs: number; done: Promise<EndReason> }
  | { status: Exclude<PlayStatus, 'played'>; key: string; detail?: string };

export interface AudioEvents {
  stateChange: { state: ManagerState };
  unlock: undefined;
  play: { id: number; key: string; channel: AudioChannel; category: AudioCategory };
  end: { id: number; key: string; reason: EndReason };
  loadError: { key: string; failure: LoadFailure };
}

export const MAX_SFX_VOICES = 6;
export const INTERRUPT_FADE_MS = 80;
/** Atenuación de la música mientras habla una voz (≈ −12 dB). */
export const DUCK_FACTOR = 0.25;
