import { cx } from '@ui/cx';

export interface PlaceholderArtProps {
  /** Glifo provisional (emoji). */
  glyph: string;
  /** Tamaño del glifo en px lógicos. */
  size?: number;
  className?: string;
}

/**
 * Ilustración PLACEHOLDER: marca claramente que no es el recurso final.
 * `data-placeholder="true"` permite localizarla en pruebas y auditar qué falta por sustituir.
 * Es decorativa (aria-hidden): el nombre accesible lo aporta el control que la contiene.
 */
export function PlaceholderArt({ glyph, size = 120, className }: PlaceholderArtProps) {
  return (
    <span
      data-placeholder="true"
      aria-hidden="true"
      className={cx('relative inline-grid place-items-center leading-none', className)}
      style={{ fontSize: size, width: size * 1.15, height: size * 1.15 }}
    >
      <span>{glyph}</span>
    </span>
  );
}
