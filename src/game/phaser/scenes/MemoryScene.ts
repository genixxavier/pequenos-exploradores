import type { ActivityItem } from '../../activities/content';
import { MemoryController, type MemoryView } from '../../activities/MemoryController';
import type { TargetRect } from '../../EventBus';
import type { GameServices } from '../../services';
import { ActivityScene } from '../ActivityScene';
import { gridLayout } from '../layout';
import { MemoryCardSprite } from '../MemoryCardSprite';

/**
 * «Memoria» común a animales y frutas: cartas boca abajo en cuadrícula; al descubrir una suena
 * su grabación. La escena solo dibuja: las reglas están en el dominio y en `MemoryController`.
 */
export class MemoryScene extends ActivityScene {
  private controller: MemoryController | null = null;
  private cards = new Map<number, MemoryCardSprite>();

  constructor(
    key: string,
    services: GameServices,
    private readonly items: readonly ActivityItem[],
    private readonly introKey?: string,
  ) {
    super(key, services);
  }

  protected build(): void {
    this.cards = new Map();
    const state = this.controller?.snapshot;
    if (!state || state.cards.length === 0) return;
    const { width, height } = this.scale;
    const boxes = gridLayout(state.cards.length, width, height, {
      gap: 24,
      margin: 24,
      maxSide: 230,
    });
    const targets: TargetRect[] = [];
    state.cards.forEach((card, i) => {
      const box = boxes[i];
      if (!box) return;
      const sprite = new MemoryCardSprite(this, {
        ...box,
        index: card.index,
        glyph: this.items.find((it) => it.id === card.itemId)?.glyph ?? '❔',
        reducedMotion: this.reducedMotion,
        faceUp: state.faceUp.includes(card.index),
        matched: state.matched.includes(card.index),
        onPress: (index) => {
          this.controller?.select(index);
        },
      });
      this.cards.set(card.index, sprite);
      targets.push({ id: `card-${card.index}`, kind: 'item', ...box });
    });
    this.publishTargets(targets);
  }

  protected onReady(): void {
    const view: MemoryView = {
      deal: () => {
        this.tweens.killAll();
        this.children.removeAll(true);
        this.build();
      },
      reveal: (index) => this.cards.get(index)?.reveal(),
      hide: (indices) => {
        for (const i of indices) this.cards.get(i)?.hide();
      },
      match: (indices) => {
        for (const i of indices) this.cards.get(i)?.match();
      },
      showComplete: () => {
        this.publishTargets([]);
      },
    };
    this.controller = new MemoryController({
      items: this.items,
      ...(this.introKey ? { introKey: this.introKey } : {}),
      audio: this.services.audio,
      bus: this.services.bus,
      rng: this.services.rng ?? Math.random,
      view,
    });
    this.onCleanup(
      this.services.bus.on('cmd:activate', ({ id }) => {
        const m = /^card-(\d+)$/.exec(id);
        if (m?.[1] !== undefined) this.controller?.select(Number(m[1]));
      }),
    );
    this.onCleanup(
      this.services.bus.on('cmd:restart', () => {
        this.controller?.restart();
      }),
    );
    this.controller.start();
  }

  protected onShutdown(): void {
    this.controller?.dispose();
    this.controller = null;
  }
}
