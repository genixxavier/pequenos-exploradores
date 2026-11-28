import { useEffect } from 'react';
import { useSaveStore } from '@state/saveStore';
import { useAudio } from '@ui/audio/AudioProvider';

/** Aplica los ajustes de Configuración al AudioManager (categorías y volumen maestro). */
export function useAudioSettingsSync(): void {
  const audio = useAudio();
  const animalSounds = useSaveStore((s) => s.save.settings.animalSounds);
  const narration = useSaveStore((s) => s.save.settings.narration);
  const music = useSaveStore((s) => s.save.settings.music);
  const volume = useSaveStore((s) => s.save.settings.masterVolume);

  useEffect(() => {
    audio.setCategoryEnabled('onomatopoeia', animalSounds);
  }, [audio, animalSounds]);
  useEffect(() => {
    audio.setCategoryEnabled('narration', narration);
  }, [audio, narration]);
  useEffect(() => {
    audio.setCategoryEnabled('music', music);
  }, [audio, music]);
  useEffect(() => {
    audio.setVolume('master', volume);
  }, [audio, volume]);
}
