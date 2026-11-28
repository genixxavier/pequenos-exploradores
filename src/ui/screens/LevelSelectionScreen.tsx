import { useParams } from 'react-router';
import { useSaveStore } from '@state/saveStore';
import { LevelNode, PlaceholderArt, ScreenHeader, SpeakerIcon, Stage } from '@ui/components';
import { PLACEHOLDER_ANIMALS, PLACEHOLDER_FRUITS, PLACEHOLDER_PUZZLE } from '@ui/placeholders';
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
 * Las estrellas son las mejores obtenidas, leídas del guardado .
 */
export function LevelSelectionScreen() {
  const { world } = useParams();
  const levels = useSaveStore((s) => s.save.progress.levels);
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
            stars={levels[`${cfg.prefix}-explore`].stars}
            tone="nature"
            icon={<PlaceholderArt glyph={cfg.glyph} size={96} hideTag />}
          />
          <Connector />
          <LevelNode
            to={`/play/${cfg.prefix}-guess`}
            levelLabel="Nivel 2"
            name="Adivina"
            stars={levels[`${cfg.prefix}-guess`].stars}
            tone="sound"
            icon={<SpeakerIcon />}
          />
          <Connector />
          <LevelNode
            to={`/play/${cfg.prefix}-memory`}
            levelLabel="Nivel 3"
            name="Memoria"
            stars={levels[`${cfg.prefix}-memory`].stars}
            tone="reward"
            icon={<PlaceholderArt glyph={PLACEHOLDER_PUZZLE.glyph} size={96} hideTag />}
          />
        </div>
      </main>
    </Stage>
  );
}
