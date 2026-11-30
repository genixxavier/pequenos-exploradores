import { INSTRUCTION } from '@content/index';
import { AUDIO_PRIORITY } from '@shared/audio';
import { useUiStore } from '@state/uiStore';
import {
  ButtonLink,
  GearIcon,
  IconButton,
  OfflineBadge,
  PlaceholderArt,
  PlayIcon,
  SoundButton,
  Stage,
} from '@ui/components';
import { useSoundPlayback } from '@ui/hooks/useSoundPlayback';
import { useVoiceSequence } from '@ui/hooks/useVoiceSequence';
import { PLACEHOLDER_ANIMALS, PLACEHOLDER_FRUITS, PLACEHOLDER_GUIDE } from '@ui/placeholders';

const dog = PLACEHOLDER_ANIMALS[0];
const cow = PLACEHOLDER_ANIMALS[2];
const apple = PLACEHOLDER_FRUITS[0];
const banana = PLACEHOLDER_FRUITS[1];

function Tree({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={`absolute ${className}`}>
      <div className="bg-deep-nature/80 size-[280px] rounded-full" />
      <div className="mx-auto -mt-[40px] h-[300px] w-14 rounded-b-3xl bg-[#936b4a]" />
    </div>
  );
}

export function WelcomeScreen() {
  const openSettings = useUiStore((s) => s.openSettings);
  const { play, playingKeys, unavailable } = useSoundPlayback();
  // Si ya hubo un gesto (p. ej. al volver al inicio) saluda sola; si no, el botón de sonido.
  useVoiceSequence([INSTRUCTION.welcome]);

  return (
    <Stage tone="sky">
      <main className="absolute inset-0">
        {/* Paisaje decorativo */}
        <div
          aria-hidden="true"
          className="bg-meadow absolute -right-40 bottom-0 h-[330px] w-[900px] rounded-[100%] portrait:h-[500px]"
        />
        <div
          aria-hidden="true"
          className="bg-meadow-deep absolute -bottom-40 -left-20 h-[330px] w-[1500px] rounded-[100%] portrait:h-[640px]"
        />
        <Tree className="top-[170px] -left-24 portrait:top-[420px] portrait:-left-32" />
        <Tree className="top-[170px] -right-24 portrait:top-[420px] portrait:-right-32" />

        <div className="absolute top-8 left-8 z-10">
          <SoundButton
            size="sm"
            label="Escuchar la bienvenida"
            playing={playingKeys.has(INSTRUCTION.welcome)}
            unavailable={unavailable.has(INSTRUCTION.welcome)}
            onClick={() => {
              void play(INSTRUCTION.welcome, { priority: AUDIO_PRIORITY.high });
            }}
          />
        </div>
        <div className="absolute top-8 right-8 z-10">
          <IconButton label="Configuración" onClick={openSettings}>
            <GearIcon />
          </IconButton>
        </div>

        {/* Título */}
        <div className="border-joy-edge bg-cream rounded-panel shadow-card absolute top-12 left-1/2 w-[760px] -translate-x-1/2 border-[8px] px-10 py-6 text-center portrait:top-[190px] portrait:w-[620px]">
          <h1 className="font-display leading-[0.95] font-bold">
            <span className="text-deep-nature text-[84px] portrait:text-[72px]">Pequeños</span>{' '}
            <br />
            <span className="text-deep-fruit text-[96px] portrait:text-[80px]">Exploradores</span>
          </h1>
          <p className="text-deep-nature text-body mt-2 font-semibold">
            ¡Escucha, descubre y aprende!
          </p>
        </div>

        {/* Personajes (placeholders): el contenedor se posiciona; el arte no. */}
        {dog && (
          <div className="absolute top-[400px] left-[190px] portrait:top-[560px] portrait:left-[50px]">
            <PlaceholderArt glyph={dog.glyph} size={150} />
          </div>
        )}
        {cow && (
          <div className="absolute top-[400px] right-[190px] portrait:top-[560px] portrait:right-[50px]">
            <PlaceholderArt glyph={cow.glyph} size={150} />
          </div>
        )}
        <div className="motion-safe:animate-bob absolute top-[370px] left-1/2 -translate-x-1/2 portrait:top-[470px]">
          <PlaceholderArt glyph={PLACEHOLDER_GUIDE.glyph} size={110} />
        </div>
        {apple && (
          <div className="absolute bottom-[40px] left-[370px] portrait:bottom-[110px] portrait:left-[110px]">
            <PlaceholderArt glyph={apple.glyph} size={80} />
          </div>
        )}
        {banana && (
          <div className="absolute right-[360px] bottom-[40px] portrait:right-[110px] portrait:bottom-[110px]">
            <PlaceholderArt glyph={banana.glyph} size={80} />
          </div>
        )}

        <OfflineBadge />

        {/* Acción principal */}
        <div className="absolute bottom-[110px] left-1/2 -translate-x-1/2 portrait:bottom-[330px]">
          <ButtonLink
            to="/worlds"
            size="xl"
            tone="nature"
            icon={<PlayIcon className="text-[56px]" />}
          >
            JUGAR
          </ButtonLink>
        </div>
      </main>
    </Stage>
  );
}
