import type {
  AudioBackend,
  BackendState,
  GainBus,
  SoundBuffer,
  StartOptions,
  VoiceHandle,
} from '@infra/audio/types';

export interface FakeBuffer extends SoundBuffer {
  /** Contenido del «archivo»: en las pruebas, la clave del sonido. */
  label: string;
}

export class FakeBus implements GainBus {
  volume = 1;
  disposed = false;
  constructor(readonly parent?: GainBus) {}
  setVolume(value: number): void {
    this.volume = value;
  }
  dispose(): void {
    this.disposed = true;
  }
}

export class FakeVoice implements VoiceHandle {
  stopped = false;
  stopFadeMs: number | null = null;
  ended = false;
  constructor(
    readonly buffer: FakeBuffer,
    readonly bus: GainBus,
    readonly options: StartOptions,
    private readonly onEnded: () => void,
  ) {}

  /** Como Web Audio: detener con fundido y terminar poco después. */
  stop(fadeMs: number): void {
    if (this.ended) return;
    this.stopped = true;
    this.stopFadeMs = fadeMs;
    queueMicrotask(() => {
      this.end();
    });
  }

  /** Fin natural del sonido. */
  end(): void {
    if (this.ended) return;
    this.ended = true;
    this.onEnded();
  }
}

/** Backend en memoria: sin Web Audio, determinista y observable. */
export class FakeAudioBackend implements AudioBackend {
  state: BackendState = 'suspended';
  unlockCalls = 0;
  suspendCalls = 0;
  resumeCalls = 0;
  closed = false;
  /** Si es true, `unlock` lanza (p. ej. el navegador lo bloquea). */
  failUnlock = false;
  /** Si es true, `unlock` termina pero el contexto sigue suspendido. */
  stayLocked = false;
  /** Si es true, `start` lanza. */
  failStart = false;
  readonly buses: FakeBus[] = [];
  readonly started: FakeVoice[] = [];
  private readonly listeners = new Set<(s: BackendState) => void>();

  unlock(): Promise<void> {
    this.unlockCalls += 1;
    if (this.failUnlock) return Promise.reject(new Error('bloqueado'));
    if (!this.stayLocked) this.setState('running');
    return Promise.resolve();
  }

  suspend(): Promise<void> {
    this.suspendCalls += 1;
    this.setState('suspended');
    return Promise.resolve();
  }

  resume(): Promise<void> {
    this.resumeCalls += 1;
    this.setState('running');
    return Promise.resolve();
  }

  close(): Promise<void> {
    this.closed = true;
    this.state = 'closed';
    this.listeners.clear();
    return Promise.resolve();
  }

  decode(data: ArrayBuffer): Promise<SoundBuffer> {
    const label = Buffer.from(data).toString('utf8');
    if (label === 'BAD') return Promise.reject(new Error('decodeAudioData falló'));
    const buffer: FakeBuffer = { duration: 1, label };
    return Promise.resolve(buffer);
  }

  createBus(parent?: GainBus): GainBus {
    const bus = new FakeBus(parent);
    this.buses.push(bus);
    return bus;
  }

  start(
    buffer: SoundBuffer,
    bus: GainBus,
    options: StartOptions,
    onEnded: () => void,
  ): VoiceHandle {
    if (this.failStart) throw new Error('start falló');
    const voice = new FakeVoice(buffer as FakeBuffer, bus, options, onEnded);
    this.started.push(voice);
    return voice;
  }

  onStateChange(cb: (state: BackendState) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  /** Simula un cambio externo (p. ej. iOS interrumpe el audio). */
  setState(state: BackendState): void {
    this.state = state;
    for (const cb of [...this.listeners]) cb(state);
  }

  get listenerCount(): number {
    return this.listeners.size;
  }

  /** Voces que no han terminado. */
  get live(): FakeVoice[] {
    return this.started.filter((v) => !v.ended);
  }

  /** Clave (label) de la voz n-ésima iniciada. */
  labelOf(index: number): string | undefined {
    return this.started[index]?.buffer.label;
  }
}
