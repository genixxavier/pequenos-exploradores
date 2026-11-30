/**
 * PLACEHOLDERS — no son recursos finales.
 * Los glifos son emojis provisionales (como en docs/vistas): se sustituirán por sprites originales
 * (ASSET-MANIFEST). Los nombres y el orden siguen las maquetas.
 */
export interface PlaceholderSpecies {
  id: string;
  name: string;
  glyph: string;
}

export const PLACEHOLDER_ANIMALS: readonly PlaceholderSpecies[] = [
  { id: 'dog', name: 'Perro', glyph: '🐶' },
  { id: 'cat', name: 'Gato', glyph: '🐱' },
  { id: 'cow', name: 'Vaca', glyph: '🐮' },
  { id: 'pig', name: 'Cerdo', glyph: '🐷' },
  { id: 'duck', name: 'Pato', glyph: '🦆' },
  { id: 'sheep', name: 'Oveja', glyph: '🐑' },
];

export const PLACEHOLDER_FRUITS: readonly PlaceholderSpecies[] = [
  { id: 'apple', name: 'Manzana', glyph: '🍎' },
  { id: 'banana', name: 'Plátano', glyph: '🍌' },
  { id: 'mango', name: 'Mango', glyph: '🥭' },
  { id: 'pineapple', name: 'Piña', glyph: '🍍' },
  { id: 'watermelon', name: 'Sandía', glyph: '🍉' },
  { id: 'orange', name: 'Naranja', glyph: '🍊' },
];

export const PLACEHOLDER_GUIDE = { id: 'guide', name: 'Guía (loro)', glyph: '🦜' } as const;
export const PLACEHOLDER_TROPHY = { id: 'trophy', name: 'Trofeo', glyph: '🏆' } as const;
export const PLACEHOLDER_PUZZLE = { id: 'puzzle', name: 'Memoria', glyph: '🧩' } as const;

/** Estrellas de ejemplo por actividad (maqueta; no hay progreso real todavía). */
export const PLACEHOLDER_STARS = { explore: 3, guess: 2, memory: 0 } as const;

/** Marca «Audio faltante» en los botones de sonido sin grabación. Se oculta con VITE_HIDE_PLACEHOLDER_TAGS=true. (Ya no se muestra ninguna etiqueta «Provisional».) */
export const SHOW_PLACEHOLDER_TAGS = import.meta.env.VITE_HIDE_PLACEHOLDER_TAGS !== 'true';

/** Arte PROVISIONAL de las seis medallas (emoji). */
export const MEDAL_GLYPH: Readonly<Record<string, string>> = {
  'first-discovery': '🐾',
  'animals-explorer': '🦁',
  'fruits-explorer': '🍓',
  'sharp-ears': '👂',
  'fruit-finder': '🔎',
  'memory-master': '🧠',
};
