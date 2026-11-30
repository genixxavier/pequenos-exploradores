import { describe, expect, it, vi } from 'vitest';
import { AUDIO_PRIORITY, type AudioAsset } from '@shared/audio';
import { AudioManager } from '@infra/audio/AudioManager';
import { DUCK_FACTOR, type PlayResult } from '@infra/audio/types';
import { FakeAudioBackend } from '../helpers/fakeAudioBackend';
import { makeFetch, type Route } from '../helpers/fakeFetch';
import { createAudioHarness } from '../helpers/audioHarness';

const asset = (
  key: string,
  channel: AudioAsset['channel'] = 'voice',
  category: AudioAsset['category'] = 'onomatopoeia',
): AudioAsset => ({
  key,
  url: `/a/${key}.mp3`,
  channel,
  category,
});

function make(
  assets: AudioAsset[],
  routes: Record<string, Route> | 'all' = 'all',
  opts: { concurrency?: number } = {},
) {
  const table: Record<string, Route> = {};
  for (const a of assets)
    if (routes === 'all' || a.url in routes)
      table[a.url] = routes === 'all' ? a.key : (routes[a.url] ?? a.key);
  if (routes !== 'all') Object.assign(table, routes);
  const backend = new FakeAudioBackend();
  const net = makeFetch(table);
  const audio = new AudioManager({ backend, fetchImpl: net.fetch, ...opts });
  audio.register(assets);
  return { audio, backend, net };
}

const played = (r: PlayResult) => {
  if (r.status !== 'played') throw new Error(`esperaba played, fue ${r.status}`);
  return r;
};

describe('AudioManager · desbloqueo', () => {
  it('empieza bloqueado y no toca el backend hasta que hay una interacción', async () => {
    const { audio, backend } = make([asset('a')]);
    expect(audio.state).toBe('locked');
    await audio.preload();
    expect(backend.unlockCalls).toBe(0);
    expect(backend.buses).toHaveLength(0);
  });

  it('unlock() es idempotente y comparte la promesa en curso', async () => {
    const { audio, backend } = make([asset('a')]);
    const [x, y] = await Promise.all([audio.unlock(), audio.unlock()]);
    expect([x, y]).toEqual([true, true]);
    await audio.unlock();
    expect(backend.unlockCalls).toBe(1);
    expect(audio.state).toBe('unlocked');
  });

  it('el desbloqueo crea el bus maestro y los de canal; emite el evento', async () => {
    const { audio, backend } = make([asset('a')]);
    const onUnlock = vi.fn();
    audio.events.on('unlock', onUnlock);
    await audio.unlock();
    expect(onUnlock).toHaveBeenCalledOnce();
    expect(backend.buses).toHaveLength(4);
  });

  it('si el navegador lo bloquea devuelve false, queda bloqueado y se puede reintentar', async () => {
    const { audio, backend } = make([asset('a')]);
    backend.failUnlock = true;
    expect(await audio.unlock()).toBe(false);
    expect(audio.state).toBe('locked');
    backend.failUnlock = false;
    expect(await audio.unlock()).toBe(true);
    expect(audio.state).toBe('unlocked');
  });

  it('si el contexto sigue suspendido tras el gesto, no cuenta como desbloqueado', async () => {
    const { audio, backend } = make([asset('a')]);
    backend.stayLocked = true;
    expect(await audio.unlock()).toBe(false);
    expect(audio.state).toBe('locked');
    const r = await audio.play('a');
    expect(r.status).toBe('locked');
    expect(backend.started).toHaveLength(0);
  });

  it('play() desbloquea por sí mismo dentro del gesto (antes de cualquier await)', async () => {
    const { audio, backend } = make([asset('a')]);
    const promise = audio.play('a');
    expect(backend.unlockCalls).toBe(1); // síncrono: aún dentro del manejador del clic
    played(await promise);
  });

  describe('installUnlockOnGesture', () => {
    it('no desbloquea sin interacción; el primer clic/toque/tecla sí, y luego se desinstala', async () => {
      const { audio, backend } = make([asset('a')]);
      const target = new EventTarget();
      const add = vi.spyOn(target, 'addEventListener');
      const remove = vi.spyOn(target, 'removeEventListener');
      audio.installUnlockOnGesture(target);
      expect(add).toHaveBeenCalled();
      expect(backend.unlockCalls).toBe(0);

      target.dispatchEvent(new Event('click'));
      await vi.waitFor(() => {
        expect(audio.state).toBe('unlocked');
      });
      expect(backend.unlockCalls).toBe(1);
      expect(remove).toHaveBeenCalled();

      target.dispatchEvent(new Event('click'));
      await Promise.resolve();
      expect(backend.unlockCalls).toBe(1);
    });

    it.each(['pointerup', 'touchend', 'keydown'])('%s también desbloquea', async (type) => {
      const { audio } = make([asset('a')]);
      const target = new EventTarget();
      audio.installUnlockOnGesture(target);
      target.dispatchEvent(new Event(type));
      await vi.waitFor(() => {
        expect(audio.state).toBe('unlocked');
      });
    });

    it('si falla, sigue escuchando para el siguiente gesto', async () => {
      const { audio, backend } = make([asset('a')]);
      backend.failUnlock = true;
      const target = new EventTarget();
      audio.installUnlockOnGesture(target);
      target.dispatchEvent(new Event('click'));
      await vi.waitFor(() => {
        expect(backend.unlockCalls).toBe(1);
      });
      backend.failUnlock = false;
      target.dispatchEvent(new Event('click'));
      await vi.waitFor(() => {
        expect(audio.state).toBe('unlocked');
      });
    });

    it('el desinstalador manual funciona', () => {
      const { audio, backend } = make([asset('a')]);
      const target = new EventTarget();
      const off = audio.installUnlockOnGesture(target);
      off();
      target.dispatchEvent(new Event('click'));
      expect(backend.unlockCalls).toBe(0);
    });
  });
});

describe('AudioManager · precarga', () => {
  it('carga y decodifica, informa progreso y NO necesita desbloqueo', async () => {
    const { audio, backend } = make([asset('a'), asset('b'), asset('c')]);
    const progress: string[] = [];
    const report = await audio.preload(undefined, {
      onProgress: (p) => progress.push(`${p.key}:${p.status}:${p.done}/${p.total}`),
    });
    expect(report).toEqual({
      requested: 3,
      loaded: ['a', 'b', 'c'],
      missing: [],
      failed: [],
      aborted: false,
    });
    expect(progress).toHaveLength(3);
    expect(progress.at(-1)).toMatch(/:3\/3$/);
    expect(audio.isLoaded('b')).toBe(true);
    expect(backend.unlockCalls).toBe(0);
  });

  it('declara los recursos faltantes sin lanzar (404 y SPA que devuelve HTML)', async () => {
    const assets = [asset('ok'), asset('gone'), asset('html')];
    const { audio } = make(assets, { '/a/ok.mp3': 'ok', '/a/html.mp3': { html: true } });
    const onError = vi.fn();
    audio.events.on('loadError', onError);
    const report = await audio.preload();
    expect(report.loaded).toEqual(['ok']);
    expect(report.missing.sort()).toEqual(['gone', 'html']);
    expect(report.failed).toEqual([]);
    expect(audio.getFailure('gone')).toMatchObject({ kind: 'missing', url: '/a/gone.mp3' });
    expect(onError).toHaveBeenCalledTimes(2);
  });

  it('distingue fallo de red, HTTP 500 y archivo no decodificable', async () => {
    const assets = [asset('net'), asset('srv'), asset('bad'), asset('empty')];
    const { audio } = make(assets, {
      '/a/net.mp3': { reject: true },
      '/a/srv.mp3': { status: 500 },
      '/a/bad.mp3': 'BAD',
      '/a/empty.mp3': { body: '' },
    });
    const report = await audio.preload();
    expect(report.failed.sort()).toEqual(['bad', 'empty', 'net', 'srv']);
    expect(audio.getFailure('net')?.kind).toBe('network');
    expect(audio.getFailure('srv')?.kind).toBe('network');
    expect(audio.getFailure('bad')?.kind).toBe('invalid');
    expect(audio.getFailure('empty')?.kind).toBe('invalid');
  });

  it('no vuelve a pedir lo ya cargado ni lo que ya falló (hasta clearFailures)', async () => {
    const { audio, net } = make([asset('ok'), asset('gone')], { '/a/ok.mp3': 'ok' });
    await audio.preload();
    await audio.preload();
    expect(net.calls).toHaveLength(2);
    audio.clearFailures();
    await audio.preload();
    expect(net.calls).toHaveLength(3);
  });

  it('respeta el límite de descargas simultáneas', async () => {
    const assets = Array.from({ length: 10 }, (_, i) => asset(`k${i}`));
    const routes: Record<string, Route> = {};
    for (const a of assets) routes[a.url] = { body: a.key, delayMs: 5 };
    const { audio, net } = make(assets, routes, { concurrency: 3 });
    const report = await audio.preload();
    expect(report.loaded).toHaveLength(10);
    expect(net.maxInFlight()).toBeLessThanOrEqual(3);
    expect(net.maxInFlight()).toBeGreaterThan(1);
  });

  it('se puede cancelar con AbortSignal', async () => {
    const assets = Array.from({ length: 8 }, (_, i) => asset(`k${i}`));
    const routes: Record<string, Route> = {};
    for (const a of assets) routes[a.url] = { body: a.key, delayMs: 20 };
    const { audio } = make(assets, routes, { concurrency: 1 });
    const controller = new AbortController();
    const promise = audio.preload(undefined, { signal: controller.signal });
    setTimeout(() => {
      controller.abort();
    }, 30);
    const report = await promise;
    expect(report.aborted).toBe(true);
    expect(report.loaded.length).toBeLessThan(8);
  });

  it('puede precargar solo algunas claves y desconocidas cuentan como faltantes', async () => {
    const { audio } = make([asset('a'), asset('b')]);
    const report = await audio.preload(['b', 'zzz']);
    expect(report.loaded).toEqual(['b']);
    expect(report.missing).toEqual(['zzz']);
    expect(audio.isLoaded('a')).toBe(false);
  });
});

describe('AudioManager · reproducción', () => {
  it('reproduce el archivo de la clave pedida (carga bajo demanda si no estaba precargado)', async () => {
    const { audio, backend } = make([asset('cow'), asset('dog')]);
    const r = played(await audio.play('cow'));
    expect(r.durationMs).toBe(1000);
    expect(backend.started).toHaveLength(1);
    expect(backend.labelOf(0)).toBe('cow'); // el buffer decodificado es el del archivo de «cow»
    expect(audio.isPlaying('cow')).toBe(true);
    expect(audio.activeKeys()).toEqual(['cow']);
  });

  it('emite play/end y resuelve `done` con el motivo', async () => {
    const { audio, backend } = make([asset('a')]);
    const events: string[] = [];
    audio.events.on('play', (e) => events.push(`play:${e.key}:${e.channel}:${e.category}`));
    audio.events.on('end', (e) => events.push(`end:${e.key}:${e.reason}`));
    const r = played(await audio.play('a'));
    backend.started[0]?.end();
    expect(await r.done).toBe('ended');
    expect(events).toEqual(['play:a:voice:onomatopoeia', 'end:a:ended']);
    expect(audio.activeCount).toBe(0);
  });

  it('clave desconocida → unknown; recurso faltante → missing; archivo roto → error', async () => {
    const { audio, backend } = make([asset('gone'), asset('bad')], { '/a/bad.mp3': 'BAD' });
    expect((await audio.play('nope')).status).toBe('unknown');
    expect((await audio.play('gone')).status).toBe('missing');
    expect((await audio.play('bad')).status).toBe('error');
    expect(backend.started).toHaveLength(0);
  });

  it('si el backend falla al iniciar, devuelve error y no deja voces colgadas', async () => {
    const { audio, backend } = make([asset('a')]);
    backend.failStart = true;
    expect((await audio.play('a')).status).toBe('error');
    expect(audio.activeCount).toBe(0);
    backend.failStart = false;
    played(await audio.play('a'));
  });

  it('opciones: loop, volumen (acotado) y fundido de entrada llegan al backend', async () => {
    const { audio, backend } = make([asset('m', 'music', 'music')]);
    played(await audio.play('m', { loop: true, volume: 7, fadeInMs: 120 }));
    expect(backend.started[0]?.options).toEqual({ loop: true, volume: 1, fadeInMs: 120 });
  });
});

describe('AudioManager · cancelación y prioridades', () => {
  it('un sonido de voz nuevo cancela el anterior (con fundido corto) y solo suena uno', async () => {
    const { audio, backend } = make([asset('a'), asset('b')]);
    const first = played(await audio.play('a'));
    const second = played(await audio.play('b'));
    expect(backend.started[0]?.stopped).toBe(true);
    expect(backend.started[0]?.stopFadeMs).toBe(80);
    expect(await first.done).toBe('interrupted');
    expect(audio.activeKeys()).toEqual(['b']);
    expect(backend.live).toHaveLength(1);
    backend.started[1]?.end();
    expect(await second.done).toBe('ended');
  });

  it('pedir lo mismo otra vez reinicia en lugar de superponer', async () => {
    const { audio, backend } = make([asset('a')]);
    played(await audio.play('a'));
    played(await audio.play('a'));
    expect(backend.started).toHaveLength(2);
    expect(backend.live).toHaveLength(1);
  });

  it('una prioridad menor NO interrumpe a una mayor (rechazada); igual o mayor sí', async () => {
    const { audio, backend } = make([asset('hi'), asset('lo'), asset('eq'), asset('crit')]);
    played(await audio.play('hi', { priority: AUDIO_PRIORITY.high }));
    expect((await audio.play('lo', { priority: AUDIO_PRIORITY.low })).status).toBe('rejected');
    expect(audio.activeKeys()).toEqual(['hi']);
    played(await audio.play('eq', { priority: AUDIO_PRIORITY.high }));
    expect(audio.activeKeys()).toEqual(['eq']);
    played(await audio.play('crit', { priority: AUDIO_PRIORITY.critical }));
    await Promise.resolve();
    expect(audio.activeKeys()).toEqual(['crit']);
    expect(backend.live).toHaveLength(1);
  });

  it('al terminar una voz de alta prioridad, ya no bloquea a las de prioridad baja', async () => {
    const { audio, backend } = make([asset('hi'), asset('lo')]);
    played(await audio.play('hi', { priority: AUDIO_PRIORITY.high }));
    backend.started[0]?.end();
    played(await audio.play('lo', { priority: AUDIO_PRIORITY.low }));
  });

  it('si llegan dos peticiones seguidas, la primera queda «superseded» y solo suena la última', async () => {
    const assets = [asset('slow'), asset('fast')];
    const { audio, backend } = make(assets, {
      '/a/slow.mp3': { body: 'slow', delayMs: 30 },
      '/a/fast.mp3': 'fast',
    });
    const p1 = audio.play('slow');
    const p2 = audio.play('fast');
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.status).toBe('superseded');
    expect(r2.status).toBe('played');
    expect(backend.started).toHaveLength(1);
    expect(backend.labelOf(0)).toBe('fast');
  });

  it('sfx es polifónico: no se cancelan entre sí, la misma clave se reinicia y el máximo se respeta', async () => {
    const assets = Array.from({ length: 8 }, (_, i) => asset(`s${i}`, 'sfx', 'sfx'));
    const { audio, backend } = make(assets);
    for (let i = 0; i < 3; i++) played(await audio.play(`s${i}`));
    expect(backend.live).toHaveLength(3);
    played(await audio.play('s0'));
    await Promise.resolve();
    expect(audio.activeKeys().filter((k) => k === 's0')).toHaveLength(1);
    for (let i = 3; i < 8; i++) played(await audio.play(`s${i}`));
    await Promise.resolve();
    expect(backend.live.length).toBeLessThanOrEqual(6);
  });

  it('la voz y los sfx son canales independientes', async () => {
    const { audio, backend } = make([asset('v'), asset('s', 'sfx', 'sfx')]);
    played(await audio.play('v'));
    played(await audio.play('s'));
    expect(backend.live).toHaveLength(2);
  });
});

describe('AudioManager · parada', () => {
  it('stop(id), stopKey, stopChannel y stopAll detienen solo lo que corresponde', async () => {
    const { audio, backend } = make([
      asset('v'),
      asset('s1', 'sfx', 'sfx'),
      asset('s2', 'sfx', 'sfx'),
      asset('m', 'music', 'music'),
    ]);
    const v = played(await audio.play('v'));
    played(await audio.play('s1'));
    played(await audio.play('s2'));
    played(await audio.play('m'));

    audio.stop(v.id, 0);
    await Promise.resolve();
    expect(audio.isPlaying('v')).toBe(false);

    audio.stopKey('s1', 0);
    await Promise.resolve();
    expect(audio.activeKeys().sort()).toEqual(['m', 's2']);

    audio.stopChannel('sfx', 0);
    await Promise.resolve();
    expect(audio.activeKeys()).toEqual(['m']);

    audio.stopAll();
    await Promise.resolve();
    expect(audio.activeCount).toBe(0);
    expect(backend.live).toHaveLength(0);
    audio.stop(9999); // id inexistente: inocuo
  });

  it('stopAll durante una carga pendiente evita que luego suene', async () => {
    const { audio, backend } = make([asset('slow')], {
      '/a/slow.mp3': { body: 'slow', delayMs: 20 },
    });
    const p = audio.play('slow');
    audio.stopAll();
    expect((await p).status).toBe('superseded');
    expect(backend.started).toHaveLength(0);
  });
});

describe('AudioManager · volumen, categorías y ducking', () => {
  it('aplica maestro y canales a los buses, acota 0..1 y trata NaN como 0', async () => {
    const { audio, backend } = make([asset('a')]);
    audio.setVolume('master', 0.4); // antes del desbloqueo: se recuerda
    await audio.unlock();
    const [master, voice, sfx, music] = backend.buses;
    expect(master?.volume).toBeCloseTo(0.4);
    audio.setVolume('voice', 5);
    expect(voice?.volume).toBe(1);
    audio.setVolume('sfx', -1);
    expect(sfx?.volume).toBe(0);
    audio.setVolume('music', Number.NaN);
    expect(music?.volume).toBe(0);
    expect(audio.getVolume('voice')).toBe(1);
  });

  it('silenciar pone el maestro a 0 y al reactivar recupera el volumen', async () => {
    const { audio, backend } = make([asset('a')]);
    await audio.unlock();
    audio.setVolume('master', 0.7);
    audio.setMuted(true);
    expect(backend.buses[0]?.volume).toBe(0);
    expect(audio.isMuted).toBe(true);
    audio.setMuted(false);
    expect(backend.buses[0]?.volume).toBeCloseTo(0.7);
  });

  it('una categoría desactivada no suena y al desactivarla se detiene lo que sonaba', async () => {
    const { audio, backend } = make([asset('ono'), asset('nar', 'voice', 'narration')]);
    played(await audio.play('ono'));
    audio.setCategoryEnabled('onomatopoeia', false);
    await Promise.resolve();
    expect(audio.isPlaying('ono')).toBe(false);
    expect((await audio.play('ono')).status).toBe('disabled');
    played(await audio.play('nar'));
    expect(audio.isCategoryEnabled('narration')).toBe(true);
    audio.setCategoryEnabled('onomatopoeia', true);
    played(await audio.play('ono'));
    expect(backend.started).toHaveLength(3);
  });

  it('la música baja ~12 dB mientras habla una voz y se recupera después', async () => {
    const { audio, backend } = make([asset('v'), asset('m', 'music', 'music')]);
    audio.setVolume('music', 0.8);
    played(await audio.play('m', { loop: true }));
    const musicBus = backend.buses[3];
    expect(musicBus?.volume).toBeCloseTo(0.8);
    played(await audio.play('v'));
    expect(musicBus?.volume).toBeCloseTo(0.8 * DUCK_FACTOR);
    backend.started[1]?.end();
    expect(musicBus?.volume).toBeCloseTo(0.8);
  });
});

describe('AudioManager · ciclo de vida de la página', () => {
  it('al ocultar la app detiene voces y suspende; al volver reanuda', async () => {
    const { audio, backend } = make([asset('a')]);
    played(await audio.play('a'));
    const doc = document.implementation.createHTMLDocument('x');
    let visibility: DocumentVisibilityState = 'visible';
    Object.defineProperty(doc, 'visibilityState', { get: () => visibility });
    audio.attachLifecycle(doc);

    visibility = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(audio.state).toBe('suspended');
    expect(backend.suspendCalls).toBe(1);
    expect(audio.isPlaying('a')).toBe(false);

    visibility = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => {
      expect(audio.state).toBe('unlocked');
    });
    expect(backend.resumeCalls).toBe(1);
  });

  it('si el sistema interrumpe el audio (iOS), vuelve a pedir desbloqueo en el siguiente gesto', async () => {
    const { audio, backend } = make([asset('a')]);
    await audio.unlock();
    backend.setState('interrupted');
    expect(audio.state).toBe('locked');
    backend.setState('running');
    expect(await audio.unlock()).toBe(true);
    expect(audio.state).toBe('unlocked');
  });
});

describe('AudioManager · limpieza (dispose)', () => {
  it('libera todo: detiene voces, desuscribe, cierra el backend y bloquea usos posteriores', async () => {
    const { audio, backend } = make([asset('a')]);
    const target = new EventTarget();
    const remove = vi.spyOn(target, 'removeEventListener');
    audio.installUnlockOnGesture(target);
    played(await audio.play('a'));
    expect(backend.listenerCount).toBe(1);

    await audio.dispose();
    expect(audio.state).toBe('disposed');
    expect(audio.activeCount).toBe(0);
    expect(backend.live).toHaveLength(0);
    expect(backend.closed).toBe(true);
    expect(backend.buses.every((b) => b.disposed)).toBe(true);
    expect(backend.listenerCount).toBe(0);
    expect(remove).toHaveBeenCalled();
    expect(audio.events.listenerCount()).toBe(0);
    expect(audio.isLoaded('a')).toBe(false);
    expect((await audio.play('a')).status).toBe('disposed');
    expect(await audio.unlock()).toBe(false);
    await expect(audio.dispose()).resolves.toBeUndefined();
  });

  it('cancela las descargas en curso al liberar', async () => {
    const { audio, net } = make([asset('slow')], { '/a/slow.mp3': { body: 'slow', delayMs: 30 } });
    const p = audio.preload();
    await Promise.resolve();
    await audio.dispose();
    expect(net.signals.get('/a/slow.mp3')?.aborted).toBe(true);
    const report = await p;
    expect(report.loaded).toEqual([]);
  });

  it('dispose durante un play() pendiente no inicia ningún sonido', async () => {
    const { audio, backend } = make([asset('slow')], {
      '/a/slow.mp3': { body: 'slow', delayMs: 20 },
    });
    const p = audio.play('slow');
    await audio.dispose();
    expect((await p).status).toBe('disposed');
    expect(backend.started).toHaveLength(0);
  });
});

describe('AudioManager con el catálogo real (arnés)', () => {
  it('registra los 71 MP3 y reproduce la onomatopeya de la vaca por su clave', async () => {
    const h = createAudioHarness(['an_cow_onoma']);
    expect(h.audio.keys()).toHaveLength(71);
    expect(h.audio.keys({ category: 'onomatopoeia' })).toHaveLength(15);
    const r = played(await h.audio.play('an_cow_onoma'));
    expect(r.key).toBe('an_cow_onoma');
    expect(h.net.calls).toContain('/assets/audio/animals/onomatopoeia/cow.mp3');
    expect(h.backend.labelOf(0)).toBe('an_cow_onoma');
  });

  it('un animal sin grabación se declara como faltante en lugar de inventar un sonido', async () => {
    const h = createAudioHarness(['an_cow_onoma']);
    const r = await h.audio.play('an_dog_onoma');
    expect(r.status).toBe('missing');
    expect(h.backend.started).toHaveLength(0);
    const report = await h.audio.preload();
    expect(report.loaded).toEqual(['an_cow_onoma']);
    expect(report.missing).toHaveLength(70);
  });
});

describe('AudioManager con la lista de archivos reales (PWA)', () => {
  it('no pide los archivos que no están en la lista: se declaran faltantes sin red', async () => {
    const h = createAudioHarness(['an_cow_onoma']);
    h.audio.setKnownPaths(new Set(['/assets/audio/animals/onomatopoeia/cow.mp3']));
    const report = await h.audio.preload(['an_cow_onoma', 'an_cow_name', 'an_dog_onoma']);
    expect(report.loaded).toEqual(['an_cow_onoma']);
    expect(report.missing.sort()).toEqual(['an_cow_name', 'an_dog_onoma']);
    // Solo se pidió el archivo que existe: ninguna petición fallida.
    expect(h.net.calls).toEqual(['/assets/audio/animals/onomatopoeia/cow.mp3']);
    const r = await h.audio.play('an_cow_name');
    expect(r.status).toBe('missing');
    expect(h.backend.started).toHaveLength(0);
  });

  it('sin lista (null) se comporta como antes: intenta pedirlo todo', async () => {
    const h = createAudioHarness(['an_cow_onoma']);
    h.audio.setKnownPaths(null);
    await h.audio.preload(['an_cow_onoma', 'an_dog_onoma']);
    expect(h.net.calls).toHaveLength(2);
  });
});
