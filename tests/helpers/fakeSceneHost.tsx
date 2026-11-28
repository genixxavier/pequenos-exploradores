import { useEffect } from 'react';
import { createRng } from '@domain/index';
import { catalog } from '@content/index';
import { animalItems, fruitItems, type ActivityItem } from '@game/activities/content';
import { ExploreController } from '@game/activities/ExploreController';
import { GuessController } from '@game/activities/GuessController';
import { MemoryController } from '@game/activities/MemoryController';
import { eventBus, type TargetRect } from '@game/EventBus';
import type { GameActivity } from '@game/services';
import { useAudio } from '@ui/audio/AudioProvider';

/**
 * Sustituto de `PhaserGame` para jsdom: no dibuja, pero monta los MISMOS controladores que las
 * escenas reales, conectados al EventBus real y al AudioManager de la prueba. Así se prueba la
 * cadena completa UI → EventBus → controlador → dominio → AudioManager.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const hostState: { seed: number; memory: MemoryController | null } = {
  seed: 5,
  memory: null,
};
const noop = (): undefined => undefined;

const itemsFor = (activity: GameActivity): ActivityItem[] =>
  activity.startsWith('fruits') ? fruitItems(catalog) : animalItems(catalog);

const rect = (id: string, kind: TargetRect['kind'], i: number): TargetRect => ({
  id,
  kind,
  x: 10 + i * 210,
  y: 10,
  width: 200,
  height: 200,
});

export function PhaserGame({ activity }: { activity?: GameActivity }) {
  const audio = useAudio();

  useEffect(() => {
    if (!activity) return;
    let teardown = (): void => undefined;
    // Como Phaser, arranca de forma asíncrona: la UI ya está suscrita al EventBus.
    const timer = setTimeout(() => {
      teardown = start();
    }, 0);
    const start = (): (() => void) => {
      const items = itemsFor(activity);
      const offs: (() => void)[] = [];
      let dispose: () => void = noop;
      let clock = 0;
      const now = () => (clock += 1000);

      if (activity.endsWith('memory')) {
        const c = new MemoryController({
          items,
          audio,
          bus: eventBus,
          rng: createRng(hostState.seed),
          mismatchMs: 120,
          matchMs: 20,
          finishMs: 20,
          view: {
            deal: (cards) => {
              eventBus.emit('layout:targets', {
                targets: cards.map((card, i) => rect(`card-${card.index}`, 'item', i)),
              });
            },
            reveal: noop,
            hide: noop,
            match: noop,
            showComplete: () => {
              eventBus.emit('layout:targets', { targets: [] });
            },
          },
        });
        hostState.memory = c;
        offs.push(
          eventBus.on('cmd:activate', ({ id }) => {
            const m = /^card-(\d+)$/.exec(id);
            if (m?.[1] !== undefined) c.select(Number(m[1]));
          }),
          eventBus.on('cmd:restart', () => {
            c.restart();
          }),
        );
        dispose = () => {
          c.dispose();
          hostState.memory = null;
        };
        c.start();
      } else if (activity.endsWith('explore')) {
        const targets = items.map((it, i) => rect(it.id, 'item', i));
        const c = new ExploreController({
          items,
          audio,
          bus: eventBus,
          now,
          view: { bounce: noop, setPlaying: noop, markMissing: noop },
        });
        offs.push(
          eventBus.on('cmd:activate', ({ id }) => {
            void c.tap(id);
          }),
        );
        dispose = () => {
          c.dispose();
        };
        eventBus.emit('layout:targets', { targets });
      } else {
        const publish = (optionIds: readonly string[]) => {
          eventBus.emit('layout:targets', {
            targets: [
              rect('repeat', 'repeat', 0),
              ...optionIds.map((id, i) => rect(id, 'item', i + 1)),
            ],
          });
        };
        const c = new GuessController({
          items,
          audio,
          bus: eventBus,
          now,
          rng: createRng(hostState.seed),
          settleMs: 0,
          view: {
            showQuestion: ({ optionIds }) => {
              publish(optionIds);
            },
            wobble: noop,
            dim: noop,
            glow: noop,
            celebrate: noop,
            setPromptPlaying: noop,
            showComplete: () => {
              eventBus.emit('layout:targets', { targets: [] });
            },
          },
        });
        offs.push(
          eventBus.on('cmd:activate', ({ id }) => {
            if (id === 'repeat') void c.repeat();
            else void c.select(id);
          }),
          eventBus.on('cmd:restart', () => {
            c.restart();
          }),
        );
        dispose = () => {
          c.dispose();
        };
        c.start();
      }
      eventBus.emit('scene:ready', { key: activity });
      return () => {
        for (const off of offs) off();
        dispose();
        audio.stopAll(0);
      };
    };
    return () => {
      clearTimeout(timer);
      teardown();
    };
  }, [activity, audio]);

  return <div data-testid="game-host" />;
}
