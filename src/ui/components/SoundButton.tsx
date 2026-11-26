import type { ButtonHTMLAttributes } from 'react';
import { cx } from '@ui/cx';
import { SHOW_PLACEHOLDER_TAGS } from '@ui/placeholders';
import { SpeakerIcon } from './icons';

export interface SoundButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  /** Nombre accesible. Por defecto «Escuchar». */
  label?: string;
  /** Estado visual «está sonando»: alternativa visual al audio (ondas + indicador). */
  playing?: boolean;
  /** El archivo de audio no existe o es inválido: no suena. Se declara con una marca visible. */
  unavailable?: boolean;
  /** `round` (icono) o `pill` (icono + texto visible, p. ej. «Escuchar pista»). */
  shape?: 'round' | 'pill';
  /** Tamaño del botón redondo. */
  size?: 'sm' | 'md' | 'lg';
}

const roundSizes = {
  sm: 'size-touch text-[52px]',
  md: 'size-40 text-[88px]',
  lg: 'size-56 text-[120px]',
};

/**
 * Botón de sonido: SIEMPRE azul (`sound`) con el mismo icono (UX-UI §5.1).
 * No reproduce audio; avisa con onClick. Las ondas solo animan con motion-safe.
 */
export function SoundButton({
  label = 'Escuchar',
  playing = false,
  unavailable = false,
  shape = 'round',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: SoundButtonProps) {
  const missingTag = unavailable && SHOW_PLACEHOLDER_TAGS && (
    <span
      data-missing-audio="true"
      aria-hidden="true"
      className="rounded-pill bg-fruit text-on-fruit absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 font-sans text-[14px] leading-none font-bold whitespace-nowrap uppercase"
    >
      Audio faltante
    </span>
  );

  const waves = playing && (
    <span
      aria-hidden="true"
      className="rounded-pill border-sound motion-safe:animate-wave pointer-events-none absolute inset-0 border-[6px]"
    />
  );

  if (shape === 'pill') {
    return (
      <button
        type={type}
        data-playing={playing}
        data-audio={unavailable ? 'missing' : 'ok'}
        className={cx(
          'focus-ring rounded-pill bg-sound text-on-sound font-display text-label min-h-touch-lg relative inline-flex items-center justify-center gap-4 px-12 font-bold',
          'border-chunky border-white shadow-[0_10px_0_0_var(--color-sound-edge)] active:translate-y-2 active:shadow-[0_2px_0_0_var(--color-sound-edge)]',
          className,
        )}
        {...rest}
      >
        {waves}
        {missingTag}
        <SpeakerIcon className="text-[48px]" />
        {label}
      </button>
    );
  }

  return (
    <button
      type={type}
      aria-label={label}
      data-playing={playing}
      data-audio={unavailable ? 'missing' : 'ok'}
      className={cx(
        'focus-ring rounded-pill bg-sound text-on-sound relative inline-grid place-items-center',
        'border-chunky border-white shadow-[0_8px_0_0_var(--color-sound-edge)] active:translate-y-1.5 active:shadow-[0_2px_0_0_var(--color-sound-edge)]',
        roundSizes[size],
        className,
      )}
      {...rest}
    >
      {waves}
      {missingTag}
      <SpeakerIcon />
    </button>
  );
}
