/**
 * Arte dibujado con vectores (no emoji) para elementos que no tienen emoji adecuado. Un «glifo»
 * con este prefijo se dibuja con `drawArt` en lugar de escribirse como texto.
 */
export const ART_PREFIX = 'art:';
export const isArtGlyph = (glyph: string): boolean => glyph.startsWith(ART_PREFIX);
export const artName = (glyph: string): string => glyph.slice(ART_PREFIX.length);
