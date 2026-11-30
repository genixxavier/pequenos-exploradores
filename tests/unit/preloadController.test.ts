import { describe, expect, it, vi } from 'vitest';
import { createEventBus } from '@game/EventBus';
import { runPreload } from '@game/phaser/preloadController';
import { createAudioHarness } from '../helpers/audioHarness';

describe('runPreload', () => {
  it('emite start → progress → complete y declara lo que falta', async () => {
    const h = createAudioHarness(['an_cow_onoma', 'an_dog_onoma']);
    const bus = createEventBus();
    const log: string[] = [];
    bus.on('preload:start', (e) => log.push(`start:${e.total}`));
    bus.on('preload:progress', (e) => log.push(`progress:${e.done}/${e.total}:${e.status}`));
    bus.on('preload:complete', (e) => log.push(`complete:${e.loaded}:${e.missing.length}`));

    const report = await runPreload({ audio: h.audio, bus });
    expect(report.loaded.sort()).toEqual(['an_cow_onoma', 'an_dog_onoma']);
    expect(log[0]).toBe('start:71');
    expect(log).toHaveLength(1 + 71 + 1);
    expect(log.at(-1)).toBe('complete:2:69');
  });

  it('puede precargar un subconjunto', async () => {
    const h = createAudioHarness(['an_cow_onoma']);
    const bus = createEventBus();
    const complete = vi.fn();
    bus.on('preload:complete', complete);
    await runPreload({ audio: h.audio, bus, keys: ['an_cow_onoma'] });
    expect(complete).toHaveBeenCalledWith({ loaded: 1, missing: [], failed: [] });
  });

  it('si se cancela no emite complete (la escena ya no existe)', async () => {
    const h = createAudioHarness(['an_cow_onoma']);
    const bus = createEventBus();
    const complete = vi.fn();
    bus.on('preload:complete', complete);
    const controller = new AbortController();
    controller.abort();
    const report = await runPreload({ audio: h.audio, bus }, controller.signal);
    expect(report.aborted).toBe(true);
    expect(complete).not.toHaveBeenCalled();
  });

  it('un recurso faltante nunca bloquea: el informe llega con missing', async () => {
    const h = createAudioHarness([]);
    const bus = createEventBus();
    const report = await runPreload({ audio: h.audio, bus, keys: ['an_cow_onoma', 'fr_apple_nA'] });
    expect(report.missing).toEqual(['an_cow_onoma', 'fr_apple_nA']);
    expect(report.aborted).toBe(false);
  });
});
