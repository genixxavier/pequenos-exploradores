import { SpeciesCard, type SpeciesCardProps } from './SpeciesCard';

export type FruitCardProps = Omit<SpeciesCardProps, 'ariaLabel'> & { ariaLabel?: string };

/** Tarjeta de fruta (borde del Huerto). */
export function FruitCard({ ariaLabel, species, ...rest }: FruitCardProps) {
  return (
    <SpeciesCard kind="fruit" species={species} ariaLabel={ariaLabel ?? species.name} {...rest} />
  );
}
