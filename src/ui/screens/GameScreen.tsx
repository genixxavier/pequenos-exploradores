import { useParams } from 'react-router';
import { catalog } from '@content/index';
import {
  AnimalCard,
  ButtonLink,
  FruitCard,
  PhaserActivity,
  PlaceholderArt,
  QuestionIcon,
  ScreenHeader,
  SoundButton,
  Stage,
  type StageTone,
} from '@ui/components';
import { usePreloadAudio } from '@ui/hooks/usePreloadAudio';
import { useSoundPlayback } from '@ui/hooks/useSoundPlayback';
import { useVisualPulse } from '@ui/hooks/useVisualPulse';
import {
  PLACEHOLDER_ANIMALS,
  PLACEHOLDER_FRUITS,
  PLACEHOLDER_GUIDE,
  type PlaceholderSpecies,
} from '@ui/placeholders';
import { AUDIO_PRIORITY } from '@shared/audio';
import { NotFoundScreen } from './NotFoundScreen';

const ACTIVITIES = [
  'animals-explore',
  'animals-guess',
  'fruits-explore',
  'fruits-guess',
  'memory',
] as const;
type Activity = (typeof ACTIVITIES)[number];

const isActivity = (v: string | undefined): v is Activity => ACTIVITIES.some((a) => a === v);

/** Clave de audio grabado de un elemento: onomatopeya (animal) o nombre hablado (fruta). */
const soundKeyOf = (kind: 'animals' | 'fruits', id: string): string | undefined =>
  kind === 'animals'
    ? catalog.animalById(id)?.assets.sound
    : catalog.fruitById(id)?.assets.nameVoice;

/** Objetivos fijos de la maqueta de «adivina»: no hay lógica de nivel todavía. */
const MOCK_GUESS = { fruitNarrationKey: 'fr_apple_nA' } as const;

/** Banner que identifica la pantalla como maqueta: la lógica de niveles no existe todavía. */
function PlaceholderBanner() {
  return (
    <div
      data-testid="placeholder-banner"
      data-placeholder="true"
      className="rounded-pill bg-ink/85 absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-4 py-1 pr-1 pl-6 font-sans text-[20px] font-bold whitespace-nowrap text-white"
    >
      MAQUETA · sin lógica de nivel
      <ButtonLink
        to="/results"
        tone="white"
        size="md"
        className="!min-h-[56px] !px-6 !text-[22px] !shadow-none"
      >
        Ver resultados
      </ButtonLink>
    </div>
  );
}

function ExploreView({ kind }: { kind: 'animals' | 'fruits' }) {
  const { play, playingKeys, unavailable } = useSoundPlayback();
  const list = kind === 'animals' ? PLACEHOLDER_ANIMALS : PLACEHOLDER_FRUITS;
  const Card = kind === 'animals' ? AnimalCard : FruitCard;
  usePreloadAudio(list.flatMap((sp) => soundKeyOf(kind, sp.id) ?? []));

  return (
    <>
      <div className="grid flex-1 grid-cols-3 content-center justify-items-center gap-x-6 gap-y-8 px-10 portrait:grid-cols-2">
        {list.map((species) => {
          const key = soundKeyOf(kind, species.id);
          // Tocar la tarjeta o su botón reproduce la grabación real.
          const trigger = () => {
            if (key) void play(key, { priority: AUDIO_PRIORITY.normal });
          };
          return (
            <Card
              key={species.id}
              species={species}
              showName
              withSound
              soundPlaying={key !== undefined && playingKeys.has(key)}
              soundUnavailable={key !== undefined && unavailable.has(key)}
              onPress={trigger}
              onSound={trigger}
            />
          );
        })}
      </div>
      <div aria-hidden="true" className="flex justify-center gap-3 pb-[104px]">
        {[true, false, false].map((on, i) => (
          <span
            key={i}
            className={`size-5 rounded-full border-4 ${on ? 'bg-deep-nature border-deep-nature' : 'border-deep-nature'}`}
          />
        ))}
      </div>
    </>
  );
}

function GuessFruitsView() {
  const { pulse } = useVisualPulse();
  const { play, playingKeys, unavailable } = useSoundPlayback();
  const promptKey = MOCK_GUESS.fruitNarrationKey;
  usePreloadAudio([promptKey]);
  const options = PLACEHOLDER_FRUITS.slice(0, 2).concat(PLACEHOLDER_FRUITS.slice(3, 4));
  return (
    <>
      <div className="flex flex-col items-center gap-4 pt-2">
        <PlaceholderArt glyph={PLACEHOLDER_GUIDE.glyph} size={110} />
        <SoundButton
          shape="pill"
          label="Escuchar pista"
          playing={playingKeys.has(promptKey)}
          unavailable={unavailable.has(promptKey)}
          onClick={() => {
            void play(promptKey, { priority: AUDIO_PRIORITY.high });
          }}
        />
      </div>
      <div className="mt-auto flex justify-center gap-6 px-10 pb-[104px] portrait:flex-col portrait:items-center">
        {options.map((s, i) => (
          <FruitCard
            key={s.id}
            species={s}
            ariaLabel={`Opción ${i + 1} de ${options.length}`}
            onPress={() => {
              pulse(`opt-${s.id}`);
            }}
          />
        ))}
      </div>
    </>
  );
}

function MemoryView() {
  const faceUp: Record<number, PlaceholderSpecies | undefined> = {
    0: PLACEHOLDER_ANIMALS[0],
    2: PLACEHOLDER_FRUITS[0],
  };
  return (
    <div className="grid flex-1 grid-cols-4 content-center justify-items-center gap-6 px-16 pb-[104px] portrait:grid-cols-2">
      {Array.from({ length: 8 }, (_, i) => {
        const up = faceUp[i];
        return (
          <button
            key={i}
            type="button"
            aria-label={up ? `Carta ${i + 1}: boca arriba` : `Carta ${i + 1}: boca abajo`}
            className={`focus-ring rounded-card border-chunky h-[210px] w-[230px] transition-transform duration-100 active:scale-95 ${up ? 'shadow-card border-white bg-white' : 'bg-reward text-on-reward border-white shadow-[0_8px_0_var(--color-reward-edge)]'} grid place-items-center text-[84px]`}
          >
            {up ? <PlaceholderArt glyph={up.glyph} size={92} /> : <QuestionIcon />}
          </button>
        );
      })}
    </div>
  );
}

interface ActivityConfig {
  title: string;
  subtitle?: string;
  backTo: string;
  tone: StageTone;
  titleClass: string;
}

const config: Record<Activity, ActivityConfig> = {
  'animals-explore': {
    title: '¡Conoce a los animales!',
    subtitle: 'Toca y escucha',
    backTo: '/worlds/animals',
    tone: 'mint',
    titleClass: 'text-deep-nature',
  },
  'animals-guess': {
    title: '¿Quién hace ese sonido?',
    backTo: '/worlds/animals',
    tone: 'cream',
    titleClass: 'text-deep-joy',
  },
  'fruits-explore': {
    title: '¡Conoce las frutas!',
    subtitle: 'Toca una fruta para escuchar su nombre',
    backTo: '/worlds/fruits',
    tone: 'cream',
    titleClass: 'text-deep-joy',
  },
  'fruits-guess': {
    title: '¿Dónde está la fruta?',
    backTo: '/worlds/fruits',
    tone: 'cream',
    titleClass: 'text-deep-joy',
  },
  memory: {
    title: 'Encuentra las parejas',
    subtitle: 'Parejas encontradas: 1 de 4',
    backTo: '/worlds',
    tone: 'lavender',
    titleClass: 'text-deep-reward',
  },
};

/**
 * Pantalla de juego (maqueta). Muestra el diseño de cada actividad SIN lógica:
 * no hay aciertos, rondas ni audio; los toques solo producen retroalimentación visual.
 */
export function GameScreen() {
  const { activity } = useParams();
  if (!isActivity(activity)) return <NotFoundScreen />;
  const cfg = config[activity];
  const isPhaser = activity === 'animals-explore' || activity === 'animals-guess';

  return (
    <Stage tone={cfg.tone}>
      <main className="absolute inset-0 flex flex-col" data-activity={activity}>
        <ScreenHeader
          title={cfg.title}
          {...(cfg.subtitle ? { subtitle: cfg.subtitle } : {})}
          backTo={cfg.backTo}
          titleClass={cfg.titleClass}
          end={undefined}
        />
        {(activity === 'animals-explore' || activity === 'animals-guess') && (
          <PhaserActivity activity={activity} backTo={cfg.backTo} />
        )}
        {activity === 'fruits-explore' && <ExploreView kind="fruits" />}
        {activity === 'fruits-guess' && <GuessFruitsView />}
        {activity === 'memory' && <MemoryView />}
        {!isPhaser && <PlaceholderBanner />}
      </main>
    </Stage>
  );
}
