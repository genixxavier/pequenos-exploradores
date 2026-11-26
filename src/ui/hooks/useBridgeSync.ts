import { useEffect } from 'react';
import { eventBus } from '@game/EventBus';
import { useUiStore } from '@state/uiStore';

/** Refleja en Zustand los eventos de Phaser (Phaser nunca lee el store directamente). */
export function useBridgeSync(): {
  activeScene: string | null;
  preload: 'idle' | 'loading' | 'done';
  preloadMissing: number;
} {
  const setActiveScene = useUiStore((s) => s.setActiveScene);
  const setPreload = useUiStore((s) => s.setPreload);
  const setPreloadMissing = useUiStore((s) => s.setPreloadMissing);
  const activeScene = useUiStore((s) => s.activeScene);
  const preload = useUiStore((s) => s.preload);
  const preloadMissing = useUiStore((s) => s.preloadMissing);

  useEffect(() => {
    const offs = [
      eventBus.on('scene:ready', ({ key }) => {
        setActiveScene(key);
      }),
      eventBus.on('preload:start', () => {
        setPreload('loading');
      }),
      eventBus.on('preload:complete', ({ missing, failed }) => {
        setPreloadMissing(missing.length + failed.length);
        setPreload('done');
      }),
    ];
    return () => {
      for (const off of offs) off();
      setActiveScene(null);
      setPreload('idle');
    };
  }, [setActiveScene, setPreload, setPreloadMissing]);

  return { activeScene, preload, preloadMissing };
}
