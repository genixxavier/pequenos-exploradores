import { Link } from 'react-router';
import { INSTRUCTION } from '@content/index';
import { useVoiceSequence } from '@ui/hooks/useVoiceSequence';
import { PlaceholderArt, ScreenHeader, Stage, StarIcon } from '@ui/components';
import { PLACEHOLDER_ANIMALS, PLACEHOLDER_FRUITS } from '@ui/placeholders';

interface WorldCardProps {
  to: string;
  label: string;
  tone: 'sound' | 'fruit';
  glyphs: readonly string[];
}

function WorldCard({ to, label, tone, glyphs }: WorldCardProps) {
  const palette =
    tone === 'sound'
      ? { card: 'bg-sky-tint border-sound', label: 'bg-sound text-on-sound' }
      : { card: 'bg-peach border-joy', label: 'bg-fruit text-on-fruit' };

  return (
    <Link
      to={to}
      aria-label={label}
      className={`focus-ring rounded-panel border-chunky shadow-card relative flex h-[440px] w-[540px] flex-col items-center justify-between p-6 transition-transform duration-100 active:scale-[0.97] portrait:h-[400px] portrait:w-[560px] ${palette.card}`}
    >
      <span
        className="relative mt-2 flex h-[270px] w-full items-center justify-center gap-2"
        aria-hidden="true"
      >
        {glyphs.map((g, i) => (
          <PlaceholderArt key={g} glyph={g} size={i === 1 ? 118 : 100} hideTag={i !== 1} />
        ))}
      </span>
      <span
        aria-hidden="true"
        className={`font-display text-button rounded-pill w-full py-5 text-center font-bold ${palette.label}`}
      >
        {label}
      </span>
    </Link>
  );
}

export function WorldSelectionScreen() {
  useVoiceSequence([INSTRUCTION.selectWorld]);
  return (
    <Stage tone="mint">
      <main className="absolute inset-0 flex flex-col">
        <ScreenHeader title="¿Qué quieres explorar?" backTo="/" />
        <div className="mt-8 flex flex-1 items-center justify-center gap-10 portrait:flex-col portrait:gap-8">
          <WorldCard
            to="/worlds/animals"
            label="Los animales"
            tone="sound"
            glyphs={PLACEHOLDER_ANIMALS.slice(2, 5).map((a) => a.glyph)}
          />
          <WorldCard
            to="/worlds/fruits"
            label="Las frutas"
            tone="fruit"
            glyphs={PLACEHOLDER_FRUITS.slice(0, 3).map((f) => f.glyph)}
          />
        </div>
        <div className="flex justify-center pb-6">
          <Link
            to="/rewards"
            className="focus-ring rounded-pill text-deep-nature font-display text-label min-h-touch flex items-center gap-3 px-8 font-bold"
          >
            <StarIcon className="text-joy text-[48px] drop-shadow-[0_3px_0_var(--color-joy-edge)]" />
            Mis recompensas
          </Link>
        </div>
      </main>
    </Stage>
  );
}
