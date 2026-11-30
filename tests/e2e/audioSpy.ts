/*
 * Este archivo parchea a propósito prototipos de Web Audio para observar la reproducción real;
 * `this` se pasa explícitamente con call/apply, por lo que estas reglas no aplican.
 */
/* eslint-disable @typescript-eslint/unbound-method, @typescript-eslint/no-confusing-void-expression */
import type { Page } from '@playwright/test';
import type { FixtureItem } from './audioFixtures';

export interface PlayedSource {
  /** Segundos del buffer decodificado que se inició. */
  duration: number;
  /** Frecuencia dominante estimada por cruces por cero (Hz). */
  hz: number;
  peak: number;
  loop: boolean;
  /** Envolvente normalizada (64 tramos): identifica el audio aunque cambie la frecuencia de muestreo. */
  env: number[];
}

export interface SpyLog {
  /** AudioContext creados. */
  contexts: number;
  sources: PlayedSource[];
  /** Llamadas a `stop()` sobre fuentes de audio. */
  stops: number;
  oscillators: number;
  speech: number;
}

interface SpyWindow {
  __audioSpy?: SpyLog;
  __lastCtx?: AudioContext;
}

/**
 * Instrumenta la Web Audio API ANTES de que cargue la app para observar qué se reproduce
 * realmente: huella de cada buffer iniciado (duración + frecuencia), y si alguien intenta
 * sintetizar con un oscilador o usar speechSynthesis.
 */
export async function installAudioSpy(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as SpyWindow & Record<string, unknown>;
    const log: SpyLog = { contexts: 0, sources: [], stops: 0, oscillators: 0, speech: 0 };
    w.__audioSpy = log;

    /** Envolvente RMS en 64 tramos, normalizada a suma 1. */
    w.__envOf = (data: Float32Array): number[] => {
      const bins = 64;
      const out = new Array<number>(bins).fill(0);
      const size = Math.max(1, Math.floor(data.length / bins));
      for (let b = 0; b < bins; b++) {
        let acc = 0;
        let n = 0;
        for (let i = b * size; i < Math.min(data.length, (b + 1) * size); i += 4) {
          const v = data[i] ?? 0;
          acc += v * v;
          n += 1;
        }
        out[b] = n ? Math.sqrt(acc / n) : 0;
      }
      const sum = out.reduce((a, c) => a + c, 0) || 1;
      return out.map((v) => v / sum);
    };

    const Base = window.AudioContext;
    class SpyContext extends Base {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        log.contexts += 1;
        w.__lastCtx = this;
      }
    }
    window.AudioContext = SpyContext;

    const createOsc = BaseAudioContext.prototype.createOscillator;
    BaseAudioContext.prototype.createOscillator = function (this: BaseAudioContext) {
      log.oscillators += 1;
      return createOsc.call(this);
    };
    const OrigOsc = window.OscillatorNode;
    window.OscillatorNode = class extends OrigOsc {
      constructor(ctx: BaseAudioContext, opts?: OscillatorOptions) {
        super(ctx, opts);
        log.oscillators += 1;
      }
    };

    if ('speechSynthesis' in window) {
      window.speechSynthesis.speak = () => {
        log.speech += 1;
      };
    }

    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (
      this: AudioBufferSourceNode,
      ...args: [number?, number?, number?]
    ) {
      const buf = this.buffer;
      // Se ignora el buffer vacío de 1 muestra con el que se «despierta» el audio en iOS.
      if (buf && buf.duration > 0.1) {
        const data = buf.getChannelData(0);
        // Histéresis (±0.05) y solo la zona activa: el relleno del decodificador MP3 añade ruido.
        let peak = 0;
        let first = -1;
        let last = -1;
        let crossings = 0;
        let sign = 0;
        for (let i = 0; i < data.length; i++) {
          const v = data[i] ?? 0;
          peak = Math.max(peak, Math.abs(v));
          if (Math.abs(v) > 0.05) {
            if (first < 0) first = i;
            last = i;
            const s = v > 0 ? 1 : -1;
            if (sign !== 0 && s !== sign) crossings += 1;
            sign = s;
          }
        }
        const activeSeconds = first < 0 ? 0 : (last - first + 1) / buf.sampleRate;
        const hz = activeSeconds > 0 ? crossings / (2 * activeSeconds) : 0;
        log.sources.push({
          duration: buf.duration,
          hz,
          peak,
          loop: this.loop,
          env: (w.__envOf as (d: Float32Array) => number[])(data),
        });
      }
      return start.apply(this, args);
    };

    const stop = AudioScheduledSourceNode.prototype.stop;
    AudioScheduledSourceNode.prototype.stop = function (
      this: AudioScheduledSourceNode,
      when?: number,
    ) {
      log.stops += 1;
      return stop.call(this, when);
    };
  });
}

export const readSpy = (page: Page): Promise<SpyLog> =>
  page.evaluate(() => (window as unknown as SpyWindow).__audioSpy!);

export const contextState = (page: Page): Promise<string | null> =>
  page.evaluate(() => (window as unknown as SpyWindow).__lastCtx?.state ?? null);

/** ¿La fuente reproducida es el archivo de esta clave? (huella: duración ±120 ms y frecuencia ±8 %). */
export function matchesFixture(src: PlayedSource, fx: FixtureItem): boolean {
  const durationOk = Math.abs(src.duration - fx.durationMs / 1000) < 0.12;
  const hzOk = Math.abs(src.hz - fx.freqHz) / fx.freqHz < 0.08;
  return durationOk && hzOk && src.peak > 0.2;
}
