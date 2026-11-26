/** Fuente única de diseño para Phaser. El espejo CSS vive en src/styles/index.css (@theme). */
export const palette = {
  nature: '#65B741',
  joy: '#FFD166',
  sound: '#4DB7E5',
  fruit: '#FF9864',
  reward: '#A78BFA',
  ink: '#2B2D42',
} as const;

export type PaletteKey = keyof typeof palette;

/** Texto sobre cada color de paleta (contraste verificado en tests/unit/tokens.test.ts). */
export const onColor = {
  nature: '#1E3D12',
  joy: '#5A3A0A',
  sound: '#0B3550',
  fruit: '#4A1D00',
  reward: '#2A1760',
} as const;

/** Texto de títulos por zona, sobre su tinte de fondo. */
export const deepColor = {
  nature: '#2F5D1F',
  joy: '#7A4E12',
  sound: '#1F5F82',
  fruit: '#8A4A10',
  reward: '#5B3FA0',
} as const;

/** Tintes de fondo por zona. */
export const tint = {
  mint: '#E8F5E0',
  cream: '#FDF3D8',
  lavender: '#E8E2F7',
  skyTint: '#D6E9F8',
  peach: '#FBE8C5',
} as const;

/** Resolución lógica del escenario (ARCHITECTURE ADR-007 y ADR-015). */
export const GAME_SIZE = { width: 1280, height: 720 } as const;

/** Escenario lógico por orientación. La UI se escala para encajar sin obligar a girar. */
export const STAGE_SIZE = {
  landscape: { width: 1280, height: 720 },
  portrait: { width: 720, height: 1280 },
} as const;

/** Tamaños táctiles lógicos mínimos (UX-UI §4). */
export const TOUCH = { min: 96, comfortable: 112, large: 128 } as const;
