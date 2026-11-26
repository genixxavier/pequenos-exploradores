import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayOptions, PlayResult } from '@infra/audio/types';
import { useAudio } from '@ui/audio/AudioProvider';

/**
 * Reproduce sonidos grabados desde la UI y expone el estado REAL de la reproducción:
 * `playingKeys` solo contiene claves que están sonando de verdad, y `unavailable` las que
 * no pudieron reproducirse porque el archivo falta o es inválido.
 */
export function useSoundPlayback() {
  const audio = useAudio();
  const [playingKeys, setPlayingKeys] = useState<ReadonlySet<string>>(
    () => new Set(audio.activeKeys()),
  );
  const [unavailable, setUnavailable] = useState<ReadonlySet<string>>(new Set());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const offPlay = audio.events.on('play', ({ key }) => {
      setPlayingKeys((prev) => new Set(prev).add(key));
    });
    const offEnd = audio.events.on('end', ({ key }) => {
      if (audio.isPlaying(key)) return;
      setPlayingKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    });
    return () => {
      mounted.current = false;
      offPlay();
      offEnd();
      // Al salir de la pantalla no debe seguir sonando la voz de esta.
      audio.stopChannel('voice');
    };
  }, [audio]);

  const play = useCallback(
    async (key: string, options?: PlayOptions): Promise<PlayResult> => {
      // `play` se invoca de forma síncrona en el gesto, así que puede desbloquear el audio.
      const result = await audio.play(key, options);
      if (mounted.current && (result.status === 'missing' || result.status === 'error')) {
        setUnavailable((prev) => new Set(prev).add(key));
      } else if (mounted.current && result.status === 'played') {
        setUnavailable((prev) => {
          if (!prev.has(key)) return prev;
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }
      return result;
    },
    [audio],
  );

  return { play, playingKeys, unavailable };
}
