import { useEffect } from 'react';
import { AUDIO_PRIORITY } from '@shared/audio';
import { useAudio } from '@ui/audio/AudioProvider';

/**
 * Reproduce unas grabaciones EN ORDEN al montar la pantalla y corta la voz al salir.
 * Solo suena si el audio ya está desbloqueado por un gesto: nunca fuerza el AudioContext antes.
 */
export function useVoiceSequence(keys: readonly string[], { requireUnlocked = true } = {}): void {
  const audio = useAudio();
  const signature = keys.join('|');

  useEffect(() => {
    if (signature === '') return;
    if (requireUnlocked && audio.state !== 'unlocked') return;
    let cancelled = false;
    const stopped = (): boolean => cancelled;
    void (async () => {
      for (const key of signature.split('|')) {
        if (stopped()) return;
        const result = await audio.play(key, { priority: AUDIO_PRIORITY.high });
        if (result.status === 'played') await result.done;
      }
    })();
    return () => {
      cancelled = true;
      audio.stopChannel('voice');
    };
  }, [audio, signature, requireUnlocked]);
}
