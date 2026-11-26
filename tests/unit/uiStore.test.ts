import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from '@state/uiStore';

describe('uiStore', () => {
  beforeEach(() => {
    useUiStore.setState({ activeScene: null, preload: 'idle', preloadMissing: 0 });
  });

  it('guarda y limpia la escena activa', () => {
    useUiStore.getState().setActiveScene('PlaceholderScene');
    expect(useUiStore.getState().activeScene).toBe('PlaceholderScene');
    useUiStore.getState().setActiveScene(null);
    expect(useUiStore.getState().activeScene).toBeNull();
  });
});
