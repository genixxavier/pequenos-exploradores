import { eventBus } from '@game/EventBus';
import { PhaserGame } from '@game/PhaserGame';
import type { GameActivity } from '@game/services';
import { useActivityBridge } from '@ui/hooks/useActivityBridge';
import { useActivityRecorder } from '@ui/hooks/useActivityRecorder';
import { useBridgeSync } from '@ui/hooks/useBridgeSync';
import { catalog } from '@content/index';
import { SHOW_PLACEHOLDER_TAGS } from '@ui/placeholders';
import { Button, ButtonLink } from './Button';
import { Confetti } from './Confetti';
import { ProgressBar } from './ProgressBar';
import { ReplayIcon } from './icons';

export interface PhaserActivityProps {
  activity: GameActivity;
}

/**
 * Hospeda una escena de actividad de Phaser. Sobre el lienzo coloca botones reales y
 * transparentes (accesibles por teclado y lectores de pantalla) que reenvían la orden a la
 * escena; el toque directo lo recibe el propio lienzo.
 */
export function PhaserActivity({ activity }: PhaserActivityProps) {
  const { activeScene, preload } = useBridgeSync();
  const { targets, progress, summary, memory, memorySummary, lastTap, answers } =
    useActivityBridge();
  useActivityRecorder(activity);
  const isGuess = activity.endsWith('-guess');
  const isMemory = activity.endsWith('-memory');
  const done = summary !== null || memorySummary !== null;

  const labelOf = (id: string, kind: string, index: number, total: number): string => {
    if (kind === 'repeat') return 'Escuchar de nuevo el sonido';
    // En «adivina» el nombre no se revela en las opciones: se identifican solo por su posición.
    // En «memoria» no se revela qué hay detrás: solo la posición de la carta.
    if (isMemory) return `Carta ${index + 1} de ${total}`;
    if (isGuess) return `Opción ${index + 1} de ${total}`;
    return `Escuchar ${(activity.startsWith('fruits') ? catalog.fruitById(id) : catalog.animalById(id))?.name ?? id}`;
  };
  const options = targets.filter((t) => t.kind === 'item');

  return (
    <div
      className="relative min-h-0 flex-1"
      data-testid="activity"
      data-scene={activeScene ?? 'loading'}
      data-preload={preload}
      data-last-tap={lastTap?.itemId ?? ''}
      data-last-audio={lastTap?.audio ?? ''}
      data-question={progress?.current ?? ''}
      data-answers={answers.total}
      data-wrong={answers.wrong}
      data-solved={answers.solved}
      data-matched={memory?.matched ?? ''}
      data-failed={memory?.failed ?? ''}
      data-complete={done ? 'true' : 'false'}
    >
      <PhaserGame activity={activity} />
      {isGuess && progress && (
        <div className="sr-only">
          <ProgressBar
            value={summary ? progress.total : progress.current - 1}
            max={progress.total}
            label="Progreso de la ronda"
          />
        </div>
      )}
      {SHOW_PLACEHOLDER_TAGS && (
        <span
          data-placeholder="true"
          className="rounded-pill bg-ink/85 pointer-events-none absolute -top-10 right-4 z-10 px-4 py-1 font-sans text-[16px] font-bold text-white"
        >
          Arte provisional
        </span>
      )}
      <div className="pointer-events-none absolute inset-0">
        {targets.map((t) => {
          const index = options.findIndex((o) => o.id === t.id);
          return (
            <button
              key={t.id}
              type="button"
              data-target={t.id}
              aria-label={labelOf(t.id, t.kind, index, options.length)}
              onClick={() => {
                eventBus.emit('cmd:activate', { id: t.id });
              }}
              style={{ left: t.x, top: t.y, width: t.width, height: t.height }}
              className="focus-ring rounded-card absolute opacity-0 focus-visible:opacity-100"
            />
          );
        })}
      </div>
      {done && (
        <div
          data-testid="guess-complete"
          className="bg-mint/95 absolute inset-0 flex flex-col items-center justify-center gap-8"
        >
          <Confetti animated />
          <h2 className="font-display text-display text-deep-nature font-bold portrait:text-[64px]">
            ¡Lo lograste!
          </h2>
          <div className="flex gap-8 portrait:flex-col">
            <Button
              tone="nature"
              size="lg"
              icon={<ReplayIcon className="text-[56px]" />}
              onClick={() => {
                eventBus.emit('cmd:restart', undefined);
              }}
            >
              Jugar otra vez
            </Button>
            <ButtonLink to="/results" tone="sound" size="lg">
              Ver resultados
            </ButtonLink>
          </div>
        </div>
      )}
    </div>
  );
}
