import { Link } from 'react-router';
import { PhaserGame } from '@game/PhaserGame';
import { useBridgeSync } from '@ui/hooks/useBridgeSync';

/** Pantalla técnica (/dev/engine): verifica la integración React + Phaser. No es parte del juego. */
export function EngineCheckScreen() {
  const { activeScene, preload, preloadMissing } = useBridgeSync();
  return (
    <main
      className="bg-ink relative h-full"
      data-scene={activeScene ?? 'loading'}
      data-preload={preload}
      data-preload-missing={preloadMissing}
    >
      <Link
        to="/worlds"
        aria-label="Volver"
        className="absolute top-4 left-4 z-10 grid size-24 place-items-center rounded-full bg-white text-4xl font-extrabold"
      >
        ‹
      </Link>
      <PhaserGame />
    </main>
  );
}
