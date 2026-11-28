import { useEffect, useRef } from 'react';
import { appAudio } from '@infra/audio/appAudio';
import type { AudioManager } from '@infra/audio/AudioManager';
import { appGameManager } from './appGameManager';
import type { GameManager } from './gameManager';
import type { GameActivity } from './services';

interface PhaserGameProps {
  manager?: GameManager;
  /** Actividad que abre el motor; sin ella, la escena base de verificación. */
  activity?: GameActivity;
  /** Audio que se corta al salir (por defecto, el de la app). */
  audio?: AudioManager;
}

/** Monta el motor en un contenedor y lo libera al desmontar. Sin lógica de juego. */
export function PhaserGame({
  manager = appGameManager,
  activity,
  audio = appAudio,
}: PhaserGameProps) {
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
      // Síncrono: los sonidos de este juego no deben seguir (ni pisar a la pantalla que viene).
      audio.stopAll(0);
      void manager.unmount();
    };
  }, [manager, activity, audio]);

  return (
    <div
      ref={containerRef}
      id="game-container"
      data-testid="game-container"
      className="size-full"
    />
  );
}
