import type { ReactNode } from 'react';
import { cx } from '@ui/cx';
import { BackIcon } from './icons';
import { IconButtonLink } from './Button';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Destino del botón «Volver». Sin él no se muestra. */
  backTo?: string;
  /** Clases de color del texto (por zona). */
  titleClass?: string;
  /** Contenido a la derecha (p. ej. contador de estrellas). */
  end?: ReactNode;
  /** Reserva alto para el botón «Volver»: necesario cuando debajo hay un lienzo que lo taparía. */
  tall?: boolean;
}

/** Cabecera común: atrás a la izquierda, título centrado (un único h1) y subtítulo breve. */
export function ScreenHeader({
  title,
  subtitle,
  backTo,
  titleClass = 'text-deep-nature',
  end,
  tall = false,
}: ScreenHeaderProps) {
  return (
    <header
      className={cx(
        'relative flex w-full flex-col items-center px-[170px] pt-8 portrait:px-[150px]',
        tall && 'min-h-[152px]',
      )}
    >
      {backTo && (
        <div className="absolute top-8 left-8">
          <IconButtonLink to={backTo} label="Volver">
            <BackIcon />
          </IconButtonLink>
        </div>
      )}
      <h1
        className={cx(
          'font-display text-title text-center font-bold text-balance portrait:text-[48px]',
          titleClass,
        )}
      >
        {title}
      </h1>
      {subtitle && (
        <p className={cx('text-body mt-1 text-center font-semibold', titleClass)}>{subtitle}</p>
      )}
      {end && <div className="absolute top-10 right-10">{end}</div>}
    </header>
  );
}
