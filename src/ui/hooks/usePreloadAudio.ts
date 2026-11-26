import { useEffect } from 'react';
import { useAudio } from '@ui/audio/AudioProvider';

/** Precarga (sin desbloquear) los sonidos de una pantalla; cancela al salir. */
export function usePreloadAudio(keys: readonly string[]): void {
  const audio = useAudio();
  const signature = keys.join('|');

  useEffect(() => {
    const controller = new AbortController();
    void audio.preload(signature ? signature.split('|') : [], { signal: controller.signal });
    return () => {
      controller.abort();
    };
  }, [audio, signature]);
}
