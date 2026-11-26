import {
  ButtonLink,
  Confetti,
  HomeIcon,
  PlaceholderArt,
  ReplayIcon,
  Stage,
  StarRating,
} from '@ui/components';
import { PLACEHOLDER_TROPHY } from '@ui/placeholders';

/** Resultados (vista 09). Valores de ejemplo: aún no hay rondas reales. */
export function ResultsScreen() {
  return (
    <Stage tone="mint">
      <main className="absolute inset-0 flex flex-col items-center justify-center gap-4 pb-6">
        <Confetti />
        <h1 className="font-display text-display text-deep-nature font-bold portrait:text-[76px]">
          ¡Lo lograste!
        </h1>
        <PlaceholderArt
          glyph={PLACEHOLDER_TROPHY.glyph}
          size={170}
          className="motion-safe:animate-bob"
        />
        <StarRating value={3} size="lg" />
        <p className="font-display text-title text-deep-nature font-bold portrait:text-[44px]">
          ¡Eres un gran explorador!
        </p>
        <div className="mt-6 flex gap-8 portrait:flex-col">
          <ButtonLink
            to="/worlds"
            tone="nature"
            size="lg"
            icon={<ReplayIcon className="text-[56px]" />}
          >
            Volver a jugar
          </ButtonLink>
          <ButtonLink to="/" tone="sound" size="lg" icon={<HomeIcon className="text-[56px]" />}>
            Ir al inicio
          </ButtonLink>
        </div>
      </main>
    </Stage>
  );
}
