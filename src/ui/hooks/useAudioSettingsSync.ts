import { useEffect } from 'react';
import { useSettingsStore } from '@state/settingsStore';
import { useAudio } from '@ui/audio/AudioProvider';

/** Aplica los ajustes de Configuración al AudioManager (categorías y volumen maestro). */
export function useAudioSettingsSync(): void {
  const audio = useAudio();
  const animalSounds = useSettingsStore((s) => s.animalSounds);
  const narration = useSettingsStore((s) => s.narration);
  const music = useSettingsStore((s) => s.music);
  const volume = useSettingsStore((s) => s.volume);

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
