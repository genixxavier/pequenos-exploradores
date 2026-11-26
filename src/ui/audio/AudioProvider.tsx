import { createContext, useContext, type ReactNode } from 'react';
import { appAudio } from '@infra/audio/appAudio';
import type { AudioManager } from '@infra/audio/AudioManager';

const AudioContext_ = createContext<AudioManager>(appAudio);

export interface AudioProviderProps {
  /** Por defecto, el AudioManager de la app. Las pruebas inyectan uno con backend falso. */
  audio?: AudioManager;
  children: ReactNode;
}

export function AudioProvider({ audio = appAudio, children }: AudioProviderProps) {
  return <AudioContext_.Provider value={audio}>{children}</AudioContext_.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAudio(): AudioManager {
  return useContext(AudioContext_);
}
