import { PlaceholderArt, QuestionIcon, ScreenHeader, Stage, StarRating } from '@ui/components';
import { PLACEHOLDER_ANIMALS, PLACEHOLDER_FRUITS, PLACEHOLDER_TROPHY } from '@ui/placeholders';

/**
 * Mis recompensas. NO tiene maqueta aprobada (UX-UI §13.2 C3): diseño provisional propio.
 * Datos de ejemplo; las recompensas ganadas nunca se pierden (BR-05).
 */
const earned = [
  PLACEHOLDER_TROPHY,
  ...PLACEHOLDER_ANIMALS.slice(0, 2),
  ...PLACEHOLDER_FRUITS.slice(0, 1),
];
const TOTAL = 8;

export function RewardsScreen() {
  return (
    <Stage tone="lavender">
      <main className="absolute inset-0 flex flex-col">
        <ScreenHeader
          title="Mis recompensas"
          subtitle="Lo que has descubierto"
          backTo="/worlds"
          titleClass="text-deep-reward"
        />
        <div className="mt-3 mb-4 flex justify-center">
          <StarRating value={3} max={3} size="md" />
        </div>
        <ul
          aria-label="Recompensas"
          className="grid flex-1 grid-cols-4 content-center justify-items-center gap-6 px-16 pb-12 portrait:grid-cols-2"
        >
          {Array.from({ length: TOTAL }, (_, i) => {
            const item = earned[i];
            return (
              <li
                key={i}
                aria-label={item ? `Recompensa ganada: ${item.name}` : 'Recompensa por descubrir'}
                className={`rounded-card border-chunky grid h-[200px] w-[230px] place-items-center ${item ? 'shadow-card border-white bg-white' : 'border-reward bg-lavender text-deep-reward border-dashed text-[72px]'}`}
              >
                {item ? <PlaceholderArt glyph={item.glyph} size={92} /> : <QuestionIcon />}
              </li>
            );
          })}
        </ul>
        <p
          data-placeholder="true"
          className="text-deep-reward pb-4 text-center font-sans text-[18px] font-bold uppercase"
        >
          Diseño provisional · sin maqueta aprobada
        </p>
      </main>
    </Stage>
  );
}
