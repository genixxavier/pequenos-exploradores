import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PhaserGame } from '@game/PhaserGame';
import { GameManager, type GameLike } from '@game/gameManager';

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
});
