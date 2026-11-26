import { useEffect, useRef } from 'react';
import { appGameManager } from './appGameManager';
import type { GameManager } from './gameManager';
import type { GameActivity } from './services';

interface PhaserGameProps {
  manager?: GameManager;
  /** Actividad que abre el motor; sin ella, la escena base de verificación. */
  activity?: GameActivity;
}

/** Monta el motor en un contenedor y lo libera al desmontar. Sin lógica de juego. */
export function PhaserGame({ manager = appGameManager, activity }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    void manager.mount(el, {
      ...(activity ? { activity } : {}),
      size: { width: el.clientWidth, height: el.clientHeight },
    });
    // clientWidth/Height son píxeles lógicos: no les afecta el `scale()` del Stage.
    const observer =
      activity && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            manager.resize(el.clientWidth, el.clientHeight);
          })
        : null;
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      void manager.unmount();
    };
  }, [manager, activity]);

  return (
    <div
      ref={containerRef}
      id="game-container"
      data-testid="game-container"
      className="size-full"
    />
  );
}
