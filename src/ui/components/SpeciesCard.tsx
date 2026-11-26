import { cx } from '@ui/cx';
import type { PlaceholderSpecies } from '@ui/placeholders';
import { CheckIcon, StarIcon } from './icons';
import { PlaceholderArt } from './PlaceholderArt';
import { SoundButton } from './SoundButton';

export type CardState = 'idle' | 'hint' | 'correct';

export interface SpeciesCardProps {
  species: PlaceholderSpecies;
  /** Nombre accesible del botón principal. En «adivina» NO debe revelar la respuesta. */
  ariaLabel: string;
  /** Muestra el nombre bajo la ilustración (modo explorar). En «adivina» va oculto. */
  showName?: boolean;
  /** Muestra el botón de sonido propio (modo explorar). */
  withSound?: boolean;
  soundLabel?: string;
  soundPlaying?: boolean;
  /** El audio de este elemento falta o no se pudo reproducir. */
  soundUnavailable?: boolean;
  state?: CardState;
  onPress?: () => void;
  onSound?: () => void;
  className?: string;
}

const toneByKind = {
  animal: 'border-card-edge',
  fruit: 'border-peach-edge',
} as const;

interface InternalProps extends SpeciesCardProps {
  kind: keyof typeof toneByKind;
}

/**
 * Base de AnimalCard y FruitCard. Estructura sin controles anidados:
 * un botón principal (toda la tarjeta) y, como hermano, el botón de sonido opcional.
 */
export function SpeciesCard({
  kind,
  species,
  ariaLabel,
  showName = false,
  withSound = false,
  soundLabel,
  soundPlaying = false,
  soundUnavailable = false,
  state = 'idle',
  onPress,
  onSound,
  className,
}: InternalProps) {
  return (
    <div
      data-kind={kind}
      data-state={state}
      className={cx('h-card-h w-card-w relative', className)}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={onPress}
        className={cx(
          'focus-ring rounded-card border-chunky shadow-card absolute inset-0 flex flex-col items-center justify-center gap-1 bg-white',
          withSound && 'pr-[100px]',
          'transition-transform duration-100 active:scale-95',
          toneByKind[kind],
          state === 'hint' && 'border-joy motion-safe:animate-pulse-soft',
          state === 'correct' && 'border-nature',
        )}
      >
        <PlaceholderArt glyph={species.glyph} size={92} />
        {showName && (
          <span className="font-display text-label text-deep-nature mt-1 font-bold">
            {species.name}
          </span>
        )}
      </button>

      {withSound && (
        <div className="absolute right-3 bottom-3">
          <SoundButton
            size="sm"
            label={soundLabel ?? `Escuchar ${species.name}`}
            playing={soundPlaying}
            unavailable={soundUnavailable}
            onClick={onSound}
          />
        </div>
      )}

      {state === 'hint' && (
        <span
          aria-hidden="true"
          className="bg-joy text-on-joy rounded-pill border-joy-edge absolute -top-4 -right-4 grid size-16 place-items-center border-4 text-[36px]"
        >
          <StarIcon />
        </span>
      )}
      {state === 'correct' && (
        <span
          aria-hidden="true"
          className="bg-nature text-on-nature rounded-pill border-nature-edge absolute -top-4 -right-4 grid size-16 place-items-center border-4 text-[36px]"
        >
          <CheckIcon />
        </span>
      )}
    </div>
  );
}
