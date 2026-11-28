import { catalog, MEDAL_PRAISE_KEY } from '@content/index';
import { AUDIO_PRIORITY } from '@shared/audio';
import { rewards, useSaveStore } from '@state/saveStore';
import { useAudio } from '@ui/audio/AudioProvider';
import { PlaceholderArt, QuestionIcon, ScreenHeader, Stage, StarIcon } from '@ui/components';
import { MEDAL_GLYPH } from '@ui/placeholders';

/**
 * Mis recompensas: las seis medallas y las estrellas acumuladas (mejor resultado de cada
 * actividad, sin duplicar repeticiones). NO tiene maqueta aprobada (UX-UI §13.2 C3): diseño
 * provisional propio. Las medallas ganadas nunca se pierden (BR-05); tocar una reproduce la
 * felicitación grabada.
 */
export function RewardsScreen() {
  const save = useSaveStore((s) => s.save);
  const audio = useAudio();
  const total = rewards.totalStars(save);
  const medals = rewards.medals(save);

  return (
    <Stage tone="lavender">
      <main className="absolute inset-0 flex flex-col" data-total-stars={total}>
        <ScreenHeader
          title="Mis recompensas"
          subtitle="Lo que has conseguido"
          backTo="/worlds"
          titleClass="text-deep-reward"
          tall
        />
        <p
          data-testid="total-stars"
          role="img"
          aria-label={`${total} de ${rewards.maxStars} estrellas`}
          className="font-display text-title text-deep-reward mt-2 mb-4 flex items-center justify-center gap-2 font-bold"
        >
          <StarIcon className="text-joy text-[64px] drop-shadow-[0_3px_0_var(--color-joy-edge)]" />
          <span aria-hidden="true">
            {total} / {rewards.maxStars}
          </span>
        </p>
        <ul
          aria-label="Medallas"
          className="grid flex-1 grid-cols-3 content-center justify-items-center gap-6 px-16 pb-12 portrait:grid-cols-2"
        >
          {medals.map(({ id, earned }) => {
            const info = catalog.medals.find((m) => m.id === id);
            const name = info?.name ?? id;
            return (
              <li
                key={id}
                data-medal={id}
                data-earned={earned}
                aria-label={earned ? `Medalla ganada: ${name}` : 'Medalla por ganar'}
                className={`rounded-card border-chunky h-[230px] w-[300px] ${earned ? 'shadow-card border-white bg-white' : 'border-reward bg-lavender text-deep-reward border-dashed'}`}
              >
                {earned ? (
                  <button
                    type="button"
                    aria-label={`Escuchar felicitación: ${name}`}
                    onClick={() => {
                      void audio.play(MEDAL_PRAISE_KEY, { priority: AUDIO_PRIORITY.high });
                    }}
                    className="focus-ring rounded-card flex size-full flex-col items-center justify-center gap-1"
                  >
                    <PlaceholderArt glyph={MEDAL_GLYPH[id] ?? '🏅'} size={92} />
                    <span className="font-display text-label text-deep-reward font-bold">
                      {name}
                    </span>
                  </button>
                ) : (
                  <span className="grid size-full place-items-center text-[72px]">
                    <QuestionIcon />
                  </span>
                )}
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
