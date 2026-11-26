import { SHOW_PLACEHOLDER_TAGS } from '@ui/placeholders';
import { cx } from '@ui/cx';

export interface PlaceholderArtProps {
  /** Glifo provisional (emoji). */
  glyph: string;
  /** Tamaño del glifo en px lógicos. */
  size?: number;
  className?: string;
  /** Oculta la etiqueta «Provisional» (p. ej. en espacios muy pequeños). */
  hideTag?: boolean;
}

/**
 * Ilustración PLACEHOLDER: marca claramente que no es el recurso final.
 * `data-placeholder="true"` permite localizarla en pruebas y auditar qué falta por sustituir.
 * Es decorativa (aria-hidden): el nombre accesible lo aporta el control que la contiene.
 */
export function PlaceholderArt({
  glyph,
  size = 120,
  className,
  hideTag = false,
}: PlaceholderArtProps) {
  return (
    <span
      data-placeholder="true"
      aria-hidden="true"
      className={cx('relative inline-grid place-items-center leading-none', className)}
      style={{ fontSize: size, width: size * 1.15, height: size * 1.15 }}
    >
      <span>{glyph}</span>
      {SHOW_PLACEHOLDER_TAGS && !hideTag && (
        <span className="rounded-pill bg-ink absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 font-sans text-[14px] leading-none font-bold whitespace-nowrap text-white uppercase opacity-80">
          Provisional
        </span>
      )}
    </span>
  );
}
