import { SpeciesCard, type SpeciesCardProps } from './SpeciesCard';

export type AnimalCardProps = Omit<SpeciesCardProps, 'ariaLabel'> & { ariaLabel?: string };

/** Tarjeta de animal. Con `showName` y `withSound` es la de «explorar»; sin ellos, la de «adivina». */
export function AnimalCard({ ariaLabel, species, ...rest }: AnimalCardProps) {
  return (
    <SpeciesCard kind="animal" species={species} ariaLabel={ariaLabel ?? species.name} {...rest} />
  );
}
