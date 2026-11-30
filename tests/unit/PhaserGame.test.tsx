import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PhaserGame } from '@game/PhaserGame';
import { eventBus } from '@game/EventBus';
import { GameManager, type GameLike } from '@game/gameManager';
import type { AudioManager } from '@infra/audio/AudioManager';

function fakeManager() {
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
  return { manager: new GameManager(factory), stats: () => ({ alive, maxAlive }) };
}

describe('PhaserGame', () => {
  it('bajo StrictMode no crea instancias duplicadas del motor', async () => {
    const { manager, stats } = fakeManager();
    render(
      <StrictMode>
        <PhaserGame manager={manager} />
      </StrictMode>,
    );
    await vi.waitFor(() => {
      expect(manager.activeCount).toBe(1);
    });
    expect(stats().maxAlive).toBe(1);
  });

  it('libera el motor al desmontar', async () => {
    const { manager } = fakeManager();
    const view = render(<PhaserGame manager={manager} />);
    await vi.waitFor(() => {
      expect(manager.activeCount).toBe(1);
    });
    view.unmount();
    await vi.waitFor(() => {
      expect(manager.activeCount).toBe(0);
    });
  });

  it('al desmontar corta el audio de forma SÍNCRONA (antes de que la pantalla siguiente empiece el suyo)', () => {
    const { manager } = fakeManager();
    const stopAll = vi.fn();
    const audio = { stopAll } as unknown as AudioManager;
    const view = render(<PhaserGame manager={manager} audio={audio} />);
    expect(stopAll).not.toHaveBeenCalled();
    view.unmount();
    // Sin esperar a que el motor termine de destruirse (es asíncrono): si no, pisaría la
    // felicitación de la pantalla de resultados, que arranca en cuanto se monta.
    expect(stopAll).toHaveBeenCalledWith(0);
  });

  it('al desmontar avisa a las escenas (host:unmount) ANTES de cortar el audio', () => {
    const { manager } = fakeManager();
    const order: string[] = [];
    const off = eventBus.on('host:unmount', () => order.push('unmount'));
    const audio = { stopAll: () => order.push('stopAll') } as unknown as AudioManager;
    const view = render(<PhaserGame manager={manager} audio={audio} />);
    view.unmount();
    off();
    expect(order).toEqual(['unmount', 'stopAll']);
  });
});
