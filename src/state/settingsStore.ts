import { create } from 'zustand';

/**
 * Ajustes de la maqueta (SettingsModal, vista 10).
 * Aún SIN persistencia: el guardado versionado llega con la fase de dominio/persistencia (DATA-MODEL §4).
 */
export interface SettingsState {
  animalSounds: boolean;
  narration: boolean;
  music: boolean;
  /** 0..1 */
  volume: number;
  setAnimalSounds: (value: boolean) => void;
  setNarration: (value: boolean) => void;
  setMusic: (value: boolean) => void;
  setVolume: (value: number) => void;
}

export const initialSettings = {
  animalSounds: true,
  narration: true,
  music: false,
  volume: 0.6,
} as const;

export const useSettingsStore = create<SettingsState>()((set) => ({
  ...initialSettings,
  setAnimalSounds: (animalSounds) => {
    set({ animalSounds });
  },
  setNarration: (narration) => {
    set({ narration });
  },
  setMusic: (music) => {
    set({ music });
  },
  setVolume: (volume) => {
    set({ volume: Math.min(1, Math.max(0, volume)) });
  },
}));
