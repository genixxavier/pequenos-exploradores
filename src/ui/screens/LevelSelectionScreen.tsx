import { useParams } from 'react-router';
import { LevelNode, PlaceholderArt, ScreenHeader, SpeakerIcon, Stage } from '@ui/components';
import {
  PLACEHOLDER_ANIMALS,
  PLACEHOLDER_FRUITS,
  PLACEHOLDER_PUZZLE,
  PLACEHOLDER_STARS,
} from '@ui/placeholders';
import { NotFoundScreen } from './NotFoundScreen';

const worlds = {
  animals: {
    title: 'El mundo de los animales',
    glyph: PLACEHOLDER_ANIMALS[0]?.glyph ?? '🐶',
    prefix: 'animals',
  },
  fruits: {
    title: 'El mundo de las frutas',
    glyph: PLACEHOLDER_FRUITS[0]?.glyph ?? '🍎',
    prefix: 'fruits',
  },
} as const;

function Connector() {
  return (
    <span
      aria-hidden="true"
      className="bg-path h-5 w-[140px] flex-none rounded-full portrait:hidden"
    />
  );
}

/**
 * Selección de actividad. Los tres niveles son SIEMPRE accesibles (sin bloqueos, vista 03).
 * Las estrellas son datos de ejemplo hasta que exista el progreso real.
 */
export function LevelSelectionScreen() {
  const { world } = useParams();
  if (world !== 'animals' && world !== 'fruits') return <NotFoundScreen />;
  const cfg = worlds[world];

  return (
    <Stage tone="mint">
      <main className="absolute inset-0 flex flex-col">
        <ScreenHeader title={cfg.title} backTo="/worlds" />
        <div className="flex flex-1 items-center justify-center gap-2 pb-8 portrait:gap-0 portrait:pb-4">
          <LevelNode
            to={`/play/${cfg.prefix}-explore`}
            levelLabel="Nivel 1"
            name="Explora"
            stars={PLACEHOLDER_STARS.explore}
            tone="nature"
            icon={<PlaceholderArt glyph={cfg.glyph} size={96} hideTag />}
          />
          <Connector />
          <LevelNode
            to={`/play/${cfg.prefix}-guess`}
            levelLabel="Nivel 2"
            name="Adivina"
            stars={PLACEHOLDER_STARS.guess}
            tone="sound"
            icon={<SpeakerIcon />}
          />
          <Connector />
          <LevelNode
            to="/play/memory"
            levelLabel="Nivel 3"
            name="Memoria"
            stars={PLACEHOLDER_STARS.memory}
            tone="reward"
            icon={<PlaceholderArt glyph={PLACEHOLDER_PUZZLE.glyph} size={96} hideTag />}
          />
        </div>
        <p
          data-placeholder="true"
          className="text-deep-nature pb-4 text-center font-sans text-[18px] font-bold uppercase"
        >
          Estrellas de ejemplo · el progreso real aún no existe
        </p>
      </main>
    </Stage>
  );
}
