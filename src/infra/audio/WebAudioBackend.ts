import type {
  AudioBackend,
  BackendState,
  GainBus,
  SoundBuffer,
  StartOptions,
  VoiceHandle,
} from './types';

interface WebSoundBuffer extends SoundBuffer {
  readonly buffer: AudioBuffer;
}

class WebGainBus implements GainBus {
  readonly node: GainNode;
  constructor(ctx: AudioContext, parent: WebGainBus | null) {
    this.node = ctx.createGain();
    this.node.connect(parent ? parent.node : ctx.destination);
  }
  setVolume(value: number): void {
    this.node.gain.value = value;
  }
  dispose(): void {
    this.node.disconnect();
  }
}

type AudioContextCtor = typeof AudioContext;
const getCtor = (): AudioContextCtor => {
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  const ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!ctor) throw new Error('Web Audio API no disponible');
  return ctor;
};

/**
 * Backend real sobre Web Audio API.
 * - El AudioContext se crea SOLO en `unlock()` (dentro de un gesto), para cumplir la política de autoplay.
 * - Antes del desbloqueo se decodifica con OfflineAudioContext, que no requiere gesto.
 * - No genera tonos ni usa speechSynthesis: solo reproduce buffers decodificados de archivos.
 */
export class WebAudioBackend implements AudioBackend {
  private ctx: AudioContext | null = null;
  private offline: OfflineAudioContext | null = null;
  private readonly listeners = new Set<(s: BackendState) => void>();

  get state(): BackendState {
    return this.ctx ? this.ctx.state : 'suspended';
  }

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const ctx = new (getCtor())();
      ctx.addEventListener('statechange', this.emitState);
      this.ctx = ctx;
    }
    await this.ctx.resume();
    // Truco de iOS: iniciar un buffer vacío dentro del gesto termina de habilitar la salida.
    const silent = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
    const src = this.ctx.createBufferSource();
    src.buffer = silent;
    src.connect(this.ctx.destination);
    src.start(0);
  }

  async suspend(): Promise<void> {
    if (this.ctx?.state === 'running') await this.ctx.suspend();
  }

  async resume(): Promise<void> {
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      await this.ctx.resume();
    }
  }

  async close(): Promise<void> {
    const ctx = this.ctx;
    this.ctx = null;
    this.offline = null;
    if (ctx) {
      ctx.removeEventListener('statechange', this.emitState);
      if (ctx.state !== 'closed') await ctx.close();
    }
    this.listeners.clear();
  }

  async decode(data: ArrayBuffer): Promise<SoundBuffer> {
    const decoder = this.ctx ?? (this.offline ??= new OfflineAudioContext(1, 1, 44100));
    const buffer = await decoder.decodeAudioData(data);
    const sound: WebSoundBuffer = { buffer, duration: buffer.duration };
    return sound;
  }

  createBus(parent?: GainBus): GainBus {
    if (!this.ctx) throw new Error('AudioContext no creado: llama a unlock() primero');
    return new WebGainBus(this.ctx, parent instanceof WebGainBus ? parent : null);
  }

  start(
    buffer: SoundBuffer,
    bus: GainBus,
    options: StartOptions,
    onEnded: () => void,
  ): VoiceHandle {
    const ctx = this.ctx;
    if (!ctx || !(bus instanceof WebGainBus)) throw new Error('Backend no listo');
    const web = buffer as WebSoundBuffer;
    const source = ctx.createBufferSource();
    source.buffer = web.buffer;
    source.loop = options.loop;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    if (options.fadeInMs > 0) {
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(options.volume, now + options.fadeInMs / 1000);
    } else {
      gain.gain.setValueAtTime(options.volume, now);
    }
    source.connect(gain);
    gain.connect(bus.node);

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      source.disconnect();
      gain.disconnect();
      onEnded();
    };
    source.onended = finish;
    source.start(0);

    return {
      stop: (fadeMs) => {
        if (finished) return;
        try {
          if (fadeMs > 0) {
            const t = ctx.currentTime;
            gain.gain.cancelScheduledValues(t);
            gain.gain.setValueAtTime(gain.gain.value, t);
            gain.gain.linearRampToValueAtTime(0, t + fadeMs / 1000);
            source.stop(t + fadeMs / 1000);
          } else {
            source.stop(0);
          }
        } catch {
          finish();
        }
      },
    };
  }

  onStateChange(cb: (state: BackendState) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private readonly emitState = (): void => {
    for (const cb of this.listeners) cb(this.state);
  };
}
