import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cx } from '@ui/cx';
import { StarRating } from './StarRating';

export interface LevelNodeProps {
  to: string;
  /** «Nivel 1», «Nivel 2»… (texto de apoyo). */
  levelLabel: string;
  /** Nombre de la actividad: Explora, Adivina, Memoria. */
  name: string;
  stars: number;
  tone: 'nature' | 'sound' | 'reward';
  icon: ReactNode;
}

const circle = {
  nature: 'bg-nature text-on-nature',
  sound: 'bg-sound text-on-sound',
  reward: 'bg-reward text-on-reward',
};

/**
 * Nodo de actividad. Es un enlace: NUNCA está bloqueado (el niño elige libremente, vista 03).
 * El nombre accesible incluye nivel, actividad y estrellas.
 */
export function LevelNode({ to, levelLabel, name, stars, tone, icon }: LevelNodeProps) {
  return (
    <Link
      to={to}
      aria-label={`${levelLabel}: ${name}. ${stars} de 3 estrellas`}
      className="focus-ring rounded-card group flex flex-col items-center gap-3 p-2"
    >
      <span
        className="font-display text-label text-deep-nature portrait:text-caption font-bold"
        aria-hidden="true"
      >
        {levelLabel}
      </span>
      <span
        className={cx(
          'rounded-pill shadow-card grid size-[200px] place-items-center border-[8px] border-white text-[96px] transition-transform duration-100 group-active:scale-95 portrait:size-[196px]',
          circle[tone],
        )}
      >
        {icon}
      </span>
      <span
        className="rounded-pill text-deep-nature font-display text-button portrait:text-label bg-white px-10 py-2 font-bold portrait:px-5"
        aria-hidden="true"
      >
        {name}
      </span>
      <StarRating value={stars} size="sm" />
    </Link>
  );
}
