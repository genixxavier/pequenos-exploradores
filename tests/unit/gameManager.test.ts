import { describe, expect, it, vi } from 'vitest';
import { GameManager, type GameLike } from '@game/gameManager';

function setup() {
  let alive = 0;
  let maxAlive = 0;
  const factory = vi.fn(async (): Promise<GameLike> => {
    await Promise.resolve();
    alive += 1;
    maxAlive = Math.max(maxAlive, alive);
    return {
      destroy: async () => {
        await Promise.resolve();
        alive -= 1;
      },
    };
  });
  const el = document.createElement('div');
  return { manager: new GameManager(factory), factory, el, stats: () => ({ alive, maxAlive }) };
}

describe('GameManager', () => {
  it('crea una sola instancia aunque se llame a mount varias veces', async () => {
    const { manager, factory, el } = setup();
    await Promise.all([manager.mount(el), manager.mount(el), manager.mount(el)]);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(manager.activeCount).toBe(1);
  });

  it('mount → unmount → mount (StrictMode) nunca solapa dos instancias', async () => {
    const { manager, el, stats } = setup();
    await Promise.all([manager.mount(el), manager.unmount(), manager.mount(el)]);
    expect(stats().maxAlive).toBe(1);
    expect(manager.activeCount).toBe(1);
    expect(manager.createdCount).toBe(2);
  });

  it('navegación rápida repetida mantiene como máximo una instancia', async () => {
    const { manager, el, stats } = setup();
    const ops: Promise<void>[] = [];
    for (let i = 0; i < 20; i++) ops.push(manager.mount(el), manager.unmount());
    await Promise.all(ops);
    expect(stats()).toEqual({ alive: 0, maxAlive: 1 });
    expect(manager.activeCount).toBe(0);
  });

  it('unmount sin instancia es inocuo', async () => {
    const { manager } = setup();
    await expect(manager.unmount()).resolves.toBeUndefined();
  });

  it('si la fábrica falla, el manager se recupera', async () => {
    const el = document.createElement('div');
    const factory = vi
      .fn<() => Promise<GameLike>>()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue({ destroy: () => Promise.resolve() });
    const manager = new GameManager(factory);
    await expect(manager.mount(el)).rejects.toThrow('boom');
    await manager.mount(el);
    expect(manager.activeCount).toBe(1);
  });
});
