import { describe, expect, it, vi } from 'vitest';
import { TypedEmitter } from '@shared/typedEmitter';

interface E {
  a: { n: number };
  b: undefined;
}

describe('TypedEmitter', () => {
  it('entrega payloads tipados y permite desuscribirse', () => {
    const bus = new TypedEmitter<E>();
    const h = vi.fn();
    const off = bus.on('a', h);
    bus.emit('a', { n: 1 });
    off();
    bus.emit('a', { n: 2 });
    expect(h).toHaveBeenCalledOnce();
    expect(h).toHaveBeenCalledWith({ n: 1 });
  });

  it('once solo dispara una vez', () => {
    const bus = new TypedEmitter<E>();
    const h = vi.fn();
    bus.once('b', h);
    bus.emit('b', undefined);
    bus.emit('b', undefined);
    expect(h).toHaveBeenCalledOnce();
  });

  it('un manejador puede desuscribirse durante la emisión sin afectar a los demás', () => {
    const bus = new TypedEmitter<E>();
    const second = vi.fn();
    const off = bus.on('a', () => {
      off();
    });
    bus.on('a', second);
    bus.emit('a', { n: 1 });
    expect(second).toHaveBeenCalledOnce();
    expect(bus.listenerCount('a')).toBe(1);
  });

  it('cuenta y limpia listeners (sin fugas)', () => {
    const bus = new TypedEmitter<E>();
    const h = vi.fn();
    bus.on('a', h);
    bus.on('b', h);
    expect(bus.listenerCount()).toBe(2);
    bus.off('a', h);
    expect(bus.listenerCount('a')).toBe(0);
    bus.clear();
    expect(bus.listenerCount()).toBe(0);
  });
});
