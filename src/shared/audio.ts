/** Tipos de audio compartidos entre contenido, infraestructura, juego y UI. */

/** Canal de mezcla. `voice` es monofónico (BR-06: una sola voz a la vez). */
export type AudioChannel = 'voice' | 'sfx' | 'music';

/** Categoría funcional; se puede activar/desactivar desde Configuración. */
export type AudioCategory = 'onomatopoeia' | 'narration' | 'sfx' | 'music';

export interface AudioAsset {
  /** Clave única, p. ej. `an_cow_onoma` (ASSET-MANIFEST §3). */
  key: string;
  /** URL local (mismo origen) del MP3. */
  url: string;
  channel: AudioChannel;
  category: AudioCategory;
}

/** Prioridades: una voz de menor prioridad no interrumpe a una de mayor. */
export const AUDIO_PRIORITY = { low: 10, normal: 50, high: 90, critical: 100 } as const;
