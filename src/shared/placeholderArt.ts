/**
 * ARTE PROVISIONAL de los animales (emoji). No son recursos finales: se sustituirán por los
 * sprites originales de ASSET-MANIFEST. Cada animal tiene un glifo propio para que las opciones
 * de «adivina» sean visualmente distintas (lo comprueba tests/unit/placeholderArt.test.ts).
 */
export const ANIMAL_GLYPH: Readonly<Record<string, string>> = {
  dog: '🐶',
  cat: '🐱',
  cow: '🐮',
  duck: '🦆',
  sheep: '🐑',
  pig: '🐷',
  horse: '🐴',
  rooster: '🐓',
  donkey: '🫏',
  frog: '🐸',
  lion: '🦁',
  elephant: '🐘',
  monkey: '🐵',
  bee: '🐝',
  chick: '🐥',
};

export const glyphOf = (id: string): string => ANIMAL_GLYPH[id] ?? '❔';
