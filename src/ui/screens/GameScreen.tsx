import { useParams } from 'react-router';
import { PhaserActivity, ScreenHeader, Stage, type StageTone } from '@ui/components';
import { NotFoundScreen } from './NotFoundScreen';

const ACTIVITIES = [
  'animals-explore',
  'animals-guess',
  'animals-memory',
  'fruits-explore',
  'fruits-guess',
  'fruits-memory',
] as const;
type Activity = (typeof ACTIVITIES)[number];

const isActivity = (v: string | undefined): v is Activity => ACTIVITIES.some((a) => a === v);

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
  'animals-memory': {
    title: 'Encuentra las parejas',
    backTo: '/worlds/animals',
    tone: 'lavender',
    titleClass: 'text-deep-reward',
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
  'fruits-memory': {
    title: 'Encuentra las parejas',
    backTo: '/worlds/fruits',
    tone: 'lavender',
    titleClass: 'text-deep-reward',
  },
};

/** Pantalla de juego: las seis actividades son escenas de Phaser (explora, adivina, memoria). */
export function GameScreen() {
  const { activity } = useParams();
  if (!isActivity(activity)) return <NotFoundScreen />;
  const cfg = config[activity];

  return (
    <Stage tone={cfg.tone}>
      <main className="absolute inset-0 flex flex-col" data-activity={activity}>
        <ScreenHeader
          title={cfg.title}
          {...(cfg.subtitle ? { subtitle: cfg.subtitle } : {})}
          backTo={cfg.backTo}
          titleClass={cfg.titleClass}
          tall
        />
        <PhaserActivity activity={activity} />
      </main>
    </Stage>
  );
}
