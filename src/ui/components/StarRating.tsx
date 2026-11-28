import { cx } from '@ui/cx';
import { StarIcon } from './icons';

export interface StarRatingProps {
  /** Estrellas conseguidas (0..max). */
  value: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Las estrellas ganadas aparecen una a una (solo con movimiento permitido). */
  animate?: boolean;
}

const sizes = { sm: 'text-[40px]', md: 'text-[64px]', lg: 'text-[96px]' };

/**
 * Valoración en estrellas. Estrella llena = rellena y de color; vacía = solo contorno.
 * La diferencia es de forma, no solo de color. Nunca se resta una estrella ya ganada.
 */
export function StarRating({
  value,
  max = 3,
  size = 'md',
  className,
  animate = false,
}: StarRatingProps) {
  const safeMax = Math.max(1, Math.floor(max));
  const filled = Math.min(Math.max(0, Math.floor(value)), safeMax);

  return (
    <span
      role="img"
      aria-label={`${filled} de ${safeMax} estrellas`}
      className={cx('inline-flex items-center gap-1', sizes[size], className)}
    >
      {Array.from({ length: safeMax }, (_, i) =>
        i < filled ? (
          <StarIcon
            key={i}
            data-filled="true"
            data-animated={animate ? 'true' : undefined}
            className={cx(
              'text-joy drop-shadow-[0_3px_0_var(--color-joy-edge)]',
              animate && 'motion-safe:animate-star-pop',
            )}
            style={animate ? { animationDelay: `${300 + i * 450}ms` } : undefined}
          />
        ) : (
          <StarIcon
            key={i}
            data-filled="false"
            className="text-transparent"
            stroke="var(--color-joy-edge)"
            strokeWidth={3}
            strokeDasharray="1 6"
          />
        ),
      )}
    </span>
  );
}
