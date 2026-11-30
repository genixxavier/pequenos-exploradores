import {
  AUDIO_PRIORITY,
  type AudioAsset,
  type AudioCategory,
  type AudioChannel,
} from '@shared/audio';
import { TypedEmitter } from '@shared/typedEmitter';
import {
  DUCK_FACTOR,
  INTERRUPT_FADE_MS,
  MAX_SFX_VOICES,
  type AudioBackend,
  type AudioEvents,
  type EndReason,
  type GainBus,
  type LoadFailure,
  type ManagerState,
  type PlayOptions,
  type PlayResult,
  type PreloadProgress,
  type PreloadReport,
  type SoundBuffer,
  type VoiceHandle,
} from './types';

export type FetchLike = (url: string, init?: { signal?: AbortSignal }) => Promise<Response>;

export interface AudioManagerOptions {
  backend: AudioBackend;
  /** Por defecto, `fetch` del navegador. Solo se piden URLs locales (mismo origen). */
  fetchImpl?: FetchLike;
  /** Descargas simultáneas en `preload` (por defecto 4). */
  concurrency?: number;
}

type VolumeTarget = 'master' | AudioChannel;

interface ActiveVoice {
  id: number;
  key: string;
  channel: AudioChannel;
  category: AudioCategory;
  priority: number;
  /** Reserva de canal asociada, que se libera al terminar. */
  claimToken: number;
  handle: VoiceHandle;
  /** Razón pendiente si se pidió detener; si no, será `ended`. */
  pendingReason: EndReason | null;
  settle: (reason: EndReason) => void;
}

type LoadOutcome = { ok: true; buffer: SoundBuffer } | { ok: false; failure: LoadFailure };

const EXCLUSIVE: Record<AudioChannel, boolean> = { voice: true, music: true, sfx: false };
const UNLOCK_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const;

/**
 * Gestor de audio de la aplicación (ARCHITECTURE §10).
 *
 * - Desbloqueo por interacción del usuario (política de autoplay).
 * - Precarga de MP3 locales con informe de recursos faltantes.
 * - Canales con volumen propio + maestro, silencio y categorías activables.
 * - Prioridades: el canal de voz es monofónico; una voz nueva interrumpe a otra de prioridad
 *   menor o igual y es rechazada si hay una de prioridad mayor (BR-06).
 * - Cancelación de sonidos anteriores, ducking de música y limpieza completa en `dispose()`.
 *
 * Solo reproduce archivos de audio decodificados: no sintetiza tonos ni usa speechSynthesis.
 */
/** Ruta sin origen ni query de una URL. */
const pathOf = (url: string): string =>
  url.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, '').split(/[?#]/)[0] ?? '';

export class AudioManager {
  readonly events = new TypedEmitter<AudioEvents>();

  private readonly backend: AudioBackend;
  private readonly fetchImpl: FetchLike;
  private knownPaths: ReadonlySet<string> | null = null;
  private readonly concurrency: number;

  private readonly registry = new Map<string, AudioAsset>();
  private readonly buffers = new Map<string, SoundBuffer>();
  private readonly failures = new Map<string, LoadFailure>();
  private readonly loading = new Map<string, Promise<LoadOutcome>>();
  private readonly voices = new Map<number, ActiveVoice>();
  private readonly claims = new Map<AudioChannel, { token: number; priority: number }>();

  private readonly volumes: Record<VolumeTarget, number> = {
    master: 1,
    voice: 1,
    sfx: 1,
    music: 1,
  };
  private readonly enabled: Record<AudioCategory, boolean> = {
    onomatopoeia: true,
    narration: true,
    sfx: true,
    music: true,
  };
  private muted = false;

  private buses: { master: GainBus; voice: GainBus; sfx: GainBus; music: GainBus } | null = null;
  private managerState: ManagerState = 'locked';
  private unlockPromise: Promise<boolean> | null = null;
  private nextVoiceId = 1;
  private nextToken = 1;
  private readonly loadAbort = new AbortController();
  private readonly disposers = new Set<() => void>();
  private offBackend: (() => void) | null = null;

  constructor(options: AudioManagerOptions) {
    this.backend = options.backend;
    this.fetchImpl = options.fetchImpl ?? ((url, init) => fetch(url, init));
    this.concurrency = Math.max(1, options.concurrency ?? 4);
  }

  // ───────────────────────── Estado y desbloqueo ─────────────────────────

  private get disposed(): boolean {
    return this.managerState === 'disposed';
  }

  get state(): ManagerState {
    return this.managerState;
  }

  /**
   * Desbloquea el audio. Debe invocarse de forma SÍNCRONA dentro de un gesto del usuario
   * (clic, toque o tecla). Es idempotente y comparte la promesa si ya está en curso.
   */
  unlock(): Promise<boolean> {
    if (this.managerState === 'disposed') return Promise.resolve(false);
    if (this.managerState === 'unlocked') return Promise.resolve(true);
    if (this.unlockPromise) return this.unlockPromise;

    this.setState('unlocking');
    const promise = (async () => {
      try {
        await this.backend.unlock();
        if (this.disposed) return false;
        if (this.backend.state !== 'running')
          throw new Error('el navegador no permitió iniciar el audio');
        this.ensureBuses();
        this.offBackend ??= this.backend.onStateChange(this.onBackendState);
        this.setState('unlocked');
        this.events.emit('unlock', undefined);
        return true;
      } catch {
        if (!this.disposed) this.setState('locked');
        return false;
      } finally {
        this.unlockPromise = null;
      }
    })();
    this.unlockPromise = promise;
    return promise;
  }

  /**
   * Escucha el primer gesto del usuario en `target` y desbloquea el audio.
   * Se desinstala solo al conseguirlo. Devuelve una función para desinstalar manualmente.
   */
  installUnlockOnGesture(target: EventTarget = document): () => void {
    const remove = () => {
      for (const type of UNLOCK_EVENTS) target.removeEventListener(type, handler, true);
      this.disposers.delete(remove);
    };
    const handler = () => {
      void this.unlock().then((ok) => {
        if (ok) remove();
      });
    };
    for (const type of UNLOCK_EVENTS) target.addEventListener(type, handler, true);
    this.disposers.add(remove);
    return remove;
  }

  /** Detiene voces y suspende el audio al ocultar la app; lo reanuda al volver. */
  attachLifecycle(doc: Document = document): () => void {
    const onVisibility = () => {
      if (doc.visibilityState === 'hidden') {
        this.stopChannel('voice', 0);
        this.stopChannel('sfx', 0);
        if (this.managerState === 'unlocked') {
          this.setState('suspended');
          void this.backend.suspend().catch(() => undefined);
        }
      } else if (this.managerState === 'suspended') {
        void this.backend
          .resume()
          .then(() => {
            if (this.managerState === 'suspended') this.setState('unlocked');
          })
          .catch(() => undefined);
      }
    };
    doc.addEventListener('visibilitychange', onVisibility);
    const remove = () => {
      doc.removeEventListener('visibilitychange', onVisibility);
      this.disposers.delete(remove);
    };
    this.disposers.add(remove);
    return remove;
  }

  // ───────────────────────────── Registro y carga ─────────────────────────────

  register(assets: readonly AudioAsset[]): void {
    for (const asset of assets) this.registry.set(asset.key, asset);
  }

  keys(filter?: { category?: AudioCategory; channel?: AudioChannel }): string[] {
    return [...this.registry.values()]
      .filter(
        (a) =>
          (!filter?.category || a.category === filter.category) &&
          (!filter?.channel || a.channel === filter.channel),
      )
      .map((a) => a.key);
  }

  isLoaded(key: string): boolean {
    return this.buffers.has(key);
  }

  /** Fallo de carga conocido (recurso faltante, red o archivo inválido), si lo hay. */
  getFailure(key: string): LoadFailure | undefined {
    return this.failures.get(key);
  }

  /** Olvida los fallos para permitir reintentar (p. ej. tras añadir archivos). */
  clearFailures(): void {
    this.failures.clear();
  }

  /**
   * Precarga y decodifica MP3. No exige desbloqueo previo. Nunca lanza por un recurso
   * faltante: lo anota en el informe (`missing`) para poder declararlo.
   */
  async preload(
    keys?: readonly string[],
    options: { signal?: AbortSignal; onProgress?: (p: PreloadProgress) => void } = {},
  ): Promise<PreloadReport> {
    const wanted = [...new Set(keys ?? this.registry.keys())];
    const report: PreloadReport = {
      requested: wanted.length,
      loaded: [],
      missing: [],
      failed: [],
      aborted: false,
    };
    let done = 0;
    let index = 0;

    const worker = async () => {
      while (index < wanted.length) {
        if (options.signal?.aborted || this.loadAbort.signal.aborted) {
          report.aborted = true;
          return;
        }
        const key = wanted[index++];
        if (key === undefined) return;
        const outcome = await this.load(key, options.signal);
        if (options.signal?.aborted) {
          report.aborted = true;
          return;
        }
        let status: PreloadProgress['status'];
        if (outcome.ok) {
          status = 'loaded';
          report.loaded.push(key);
        } else if (outcome.failure.kind === 'missing') {
          status = 'missing';
          report.missing.push(key);
        } else {
          status = 'failed';
          report.failed.push(key);
        }
        done += 1;
        options.onProgress?.({ key, status, done, total: wanted.length });
      }
    };

    await Promise.all(Array.from({ length: Math.min(this.concurrency, wanted.length) }, worker));
    return report;
  }

  // ───────────────────────────── Reproducción ─────────────────────────────

  /**
   * Reproduce un sonido registrado. Si hace falta, desbloquea el audio y carga el archivo.
   * Llamar desde un manejador de gesto del usuario (clic/toque).
   */
  play(key: string, options: PlayOptions = {}): Promise<PlayResult> {
    return this.playInternal(key, options);
  }

  private async playInternal(key: string, options: PlayOptions): Promise<PlayResult> {
    if (this.managerState === 'disposed') return { status: 'disposed', key };
    const asset = this.registry.get(key);
    if (!asset) return { status: 'unknown', key };
    if (!this.enabled[asset.category]) return { status: 'disabled', key };

    const priority = options.priority ?? AUDIO_PRIORITY.normal;
    const claim = this.claimChannel(asset.channel, priority);
    if (!claim) return { status: 'rejected', key, detail: 'hay un sonido de mayor prioridad' };

    // Se inicia el desbloqueo ANTES de cualquier await para seguir dentro del gesto del usuario.
    const unlocking = this.unlock();
    const loading = this.load(key);
    const [unlocked, outcome] = await Promise.all([unlocking, loading]);

    if (this.disposed) return { status: 'disposed', key };
    if (!this.isCurrentClaim(asset.channel, claim.token)) return { status: 'superseded', key };
    if (!unlocked) {
      this.releaseClaim(asset.channel, claim.token);
      return { status: 'locked', key };
    }
    if (!outcome.ok) {
      this.releaseClaim(asset.channel, claim.token);
      return {
        status: outcome.failure.kind === 'missing' ? 'missing' : 'error',
        key,
        detail: outcome.failure.detail ?? outcome.failure.kind,
      };
    }
    if (!this.enabled[asset.category]) return { status: 'disabled', key };

    // Cancelar sonidos anteriores del canal según su política.
    this.makeRoom(asset, priority);

    const bus = this.buses?.[asset.channel];
    if (!bus) return { status: 'locked', key };

    const id = this.nextVoiceId++;
    let settle!: (reason: EndReason) => void;
    const done = new Promise<EndReason>((resolve) => {
      settle = resolve;
    });

    const voice: ActiveVoice = {
      id,
      key,
      channel: asset.channel,
      category: asset.category,
      priority,
      claimToken: claim.token,
      handle: { stop: () => undefined },
      pendingReason: null,
      settle,
    };
    this.voices.set(id, voice);
    try {
      voice.handle = this.backend.start(
        outcome.buffer,
        bus,
        {
          loop: options.loop ?? false,
          volume: clamp01(options.volume ?? 1),
          fadeInMs: options.fadeInMs ?? 0,
        },
        () => {
          this.onVoiceEnded(id);
        },
      );
    } catch (error) {
      this.voices.delete(id);
      this.releaseClaim(asset.channel, claim.token);
      return {
        status: 'error',
        key,
        detail: error instanceof Error ? error.message : 'error de reproducción',
      };
    }

    this.applyDucking();
    this.events.emit('play', { id, key, channel: asset.channel, category: asset.category });
    return {
      status: 'played',
      id,
      key,
      durationMs: Math.round(outcome.buffer.duration * 1000),
      done,
    };
  }

  // ─────────────────────────────── Parada ───────────────────────────────

  stop(id: number, fadeMs: number = INTERRUPT_FADE_MS): void {
    this.stopVoice(id, 'stopped', fadeMs);
  }

  stopKey(key: string, fadeMs: number = INTERRUPT_FADE_MS): void {
    for (const v of [...this.voices.values()])
      if (v.key === key) this.stopVoice(v.id, 'stopped', fadeMs);
  }

  stopChannel(channel: AudioChannel, fadeMs: number = INTERRUPT_FADE_MS): void {
    this.claims.delete(channel);
    for (const v of [...this.voices.values()])
      if (v.channel === channel) this.stopVoice(v.id, 'stopped', fadeMs);
  }

  stopAll(fadeMs = 0): void {
    this.claims.clear();
    for (const v of [...this.voices.values()]) this.stopVoice(v.id, 'stopped', fadeMs);
  }

  /** Sonidos que suenan ahora mismo. */
  get activeCount(): number {
    return this.voices.size;
  }

  activeKeys(): string[] {
    return [...this.voices.values()].map((v) => v.key);
  }

  isPlaying(key: string): boolean {
    return [...this.voices.values()].some((v) => v.key === key);
  }

  // ─────────────────────────── Volumen y ajustes ───────────────────────────

  setVolume(target: VolumeTarget, value: number): void {
    this.volumes[target] = clamp01(value);
    this.applyVolumes();
  }

  getVolume(target: VolumeTarget): number {
    return this.volumes[target];
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolumes();
  }

  get isMuted(): boolean {
    return this.muted;
  }

  /** Activa/desactiva una categoría. Al desactivarla se detienen sus sonidos en curso. */
  setCategoryEnabled(category: AudioCategory, enabled: boolean): void {
    this.enabled[category] = enabled;
    if (!enabled) {
      for (const v of [...this.voices.values()]) {
        if (v.category === category) this.stopVoice(v.id, 'stopped', INTERRUPT_FADE_MS);
      }
    }
  }

  isCategoryEnabled(category: AudioCategory): boolean {
    return this.enabled[category];
  }

  // ───────────────────────────── Limpieza ─────────────────────────────

  /** Libera todo: detiene sonidos, cancela cargas, quita listeners y cierra el contexto. */
  async dispose(): Promise<void> {
    if (this.managerState === 'disposed') return;
    this.stopAll(0);
    this.loadAbort.abort();
    for (const remove of [...this.disposers]) remove();
    this.offBackend?.();
    this.offBackend = null;
    if (this.buses) {
      for (const bus of Object.values(this.buses)) bus.dispose();
      this.buses = null;
    }
    this.buffers.clear();
    this.failures.clear();
    this.loading.clear();
    this.claims.clear();
    this.setState('disposed');
    this.events.clear();
    await this.backend.close().catch(() => undefined);
  }

  // ───────────────────────────── Internos ─────────────────────────────

  /**
   * Rutas (sin origen) de los archivos que REALMENTE existen. Si se indica, las claves cuyo archivo
   * no esté en la lista se declaran faltantes sin hacer ninguna petición. `null` = no filtrar.
   */
  setKnownPaths(paths: ReadonlySet<string> | null): void {
    this.knownPaths = paths;
  }

  private load(key: string, signal?: AbortSignal): Promise<LoadOutcome> {
    const cached = this.buffers.get(key);
    if (cached) return Promise.resolve({ ok: true, buffer: cached });
    const known = this.failures.get(key);
    if (known) return Promise.resolve({ ok: false, failure: known });
    const inFlight = this.loading.get(key);
    if (inFlight) return inFlight;

    const asset = this.registry.get(key);
    if (!asset) {
      return Promise.resolve({
        ok: false,
        failure: { kind: 'missing', url: '', detail: 'clave no registrada' },
      });
    }

    // Con la lista de archivos reales conocida (PWA), lo que no existe NO se pide: así no hay
    // peticiones fallidas ni ruido en la consola (sobre todo sin conexión). Se declara faltante.
    if (this.knownPaths && !this.knownPaths.has(pathOf(asset.url))) {
      const failure: LoadFailure = {
        kind: 'missing',
        url: asset.url,
        detail: 'no está en la lista de archivos',
      };
      this.failures.set(key, failure);
      this.events.emit('loadError', { key, failure });
      return Promise.resolve({ ok: false, failure });
    }

    const task = this.fetchAndDecode(key, asset.url, signal).finally(() => {
      this.loading.delete(key);
    });
    this.loading.set(key, task);
    return task;
  }

  private async fetchAndDecode(
    key: string,
    url: string,
    signal?: AbortSignal,
  ): Promise<LoadOutcome> {
    const fail = (failure: LoadFailure, remember = true): LoadOutcome => {
      if (remember && !this.loadAbort.signal.aborted) {
        this.failures.set(key, failure);
        this.events.emit('loadError', { key, failure });
      }
      return { ok: false, failure };
    };

    try {
      const res = await this.fetchImpl(url, { signal: signal ?? this.loadAbort.signal });
      if (res.status === 404 || res.status === 410)
        return fail({ kind: 'missing', url, detail: `HTTP ${res.status}` });
      if (!res.ok) return fail({ kind: 'network', url, detail: `HTTP ${res.status}` });
      // Un SPA puede responder 200 con index.html para rutas inexistentes.
      const type = res.headers.get('content-type') ?? '';
      if (type.includes('text/html'))
        return fail({ kind: 'missing', url, detail: 'respuesta HTML (archivo inexistente)' });

      const data = await res.arrayBuffer();
      if (data.byteLength === 0) return fail({ kind: 'invalid', url, detail: 'archivo vacío' });
      try {
        const buffer = await this.backend.decode(data);
        if (this.loadAbort.signal.aborted)
          return { ok: false, failure: { kind: 'network', url, detail: 'cancelado' } };
        this.buffers.set(key, buffer);
        return { ok: true, buffer };
      } catch {
        return fail({ kind: 'invalid', url, detail: 'no se pudo decodificar el audio' });
      }
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === 'AbortError';
      return fail(
        { kind: 'network', url, detail: aborted ? 'cancelado' : 'error de red' },
        !aborted,
      );
    }
  }

  /** Reserva el canal. Devuelve `null` si hay una reserva de mayor prioridad. */
  private claimChannel(channel: AudioChannel, priority: number): { token: number } | null {
    if (!EXCLUSIVE[channel]) return { token: this.nextToken++ };
    const current = this.claims.get(channel);
    if (current && current.priority > priority) return null;
    const token = this.nextToken++;
    this.claims.set(channel, { token, priority });
    return { token };
  }

  private isCurrentClaim(channel: AudioChannel, token: number): boolean {
    if (!EXCLUSIVE[channel]) return true;
    return this.claims.get(channel)?.token === token;
  }

  private releaseClaim(channel: AudioChannel, token: number): void {
    if (this.claims.get(channel)?.token === token) this.claims.delete(channel);
  }

  private makeRoom(asset: AudioAsset, priority: number): void {
    const sameChannel = [...this.voices.values()].filter((v) => v.channel === asset.channel);
    if (EXCLUSIVE[asset.channel]) {
      for (const v of sameChannel) this.stopVoice(v.id, 'interrupted', INTERRUPT_FADE_MS);
      return;
    }
    // sfx: la misma clave se reinicia; si hay demasiadas voces se roba la de menor prioridad/más antigua.
    for (const v of sameChannel) if (v.key === asset.key) this.stopVoice(v.id, 'interrupted', 0);
    const remaining = sameChannel.filter((v) => this.voices.has(v.id));
    if (remaining.length >= MAX_SFX_VOICES) {
      const victim = [...remaining].sort((a, b) => a.priority - b.priority || a.id - b.id)[0];
      if (victim && victim.priority <= priority) this.stopVoice(victim.id, 'interrupted', 0);
    }
  }

  private stopVoice(id: number, reason: EndReason, fadeMs: number): void {
    const voice = this.voices.get(id);
    if (!voice) return;
    voice.pendingReason ??= reason;
    voice.handle.stop(fadeMs);
  }

  private onVoiceEnded(id: number): void {
    const voice = this.voices.get(id);
    if (!voice) return;
    this.voices.delete(id);
    const reason = voice.pendingReason ?? 'ended';
    this.releaseClaim(voice.channel, voice.claimToken);
    voice.settle(reason);
    this.applyDucking();
    this.events.emit('end', { id, key: voice.key, reason });
  }

  private ensureBuses(): void {
    if (this.buses) return;
    const master = this.backend.createBus();
    this.buses = {
      master,
      voice: this.backend.createBus(master),
      sfx: this.backend.createBus(master),
      music: this.backend.createBus(master),
    };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.buses) return;
    this.buses.master.setVolume(this.muted ? 0 : this.volumes.master);
    this.buses.voice.setVolume(this.volumes.voice);
    this.buses.sfx.setVolume(this.volumes.sfx);
    this.applyDucking();
  }

  /** Música más baja mientras habla una voz. */
  private applyDucking(): void {
    if (!this.buses) return;
    const voiceActive = [...this.voices.values()].some((v) => v.channel === 'voice');
    this.buses.music.setVolume(this.volumes.music * (voiceActive ? DUCK_FACTOR : 1));
  }

  private readonly onBackendState = (state: string): void => {
    if (this.managerState === 'disposed') return;
    if (state === 'running' && this.managerState === 'suspended') this.setState('unlocked');
    if (state === 'interrupted' || state === 'suspended') {
      // iOS puede interrumpir el audio (llamada, Siri): se vuelve a pedir desbloqueo en el siguiente gesto.
      if (this.managerState === 'unlocked') this.setState('locked');
    }
  };

  private setState(state: ManagerState): void {
    if (this.managerState === state) return;
    this.managerState = state;
    this.events.emit('stateChange', { state });
  }
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
