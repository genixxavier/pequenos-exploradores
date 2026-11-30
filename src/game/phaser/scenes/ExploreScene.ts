import type { ActivityItem } from '../../activities/content';
import { ExploreController, type ExploreView } from '../../activities/ExploreController';
import type { GameServices } from '../../services';
import { ActivityScene } from '../ActivityScene';
import { CardSprite } from '../CardSprite';
import { gridLayout } from '../layout';

/**
 * «Conoce …»: tocar un elemento reproduce su grabación y lo anima. Es común a animales y frutas;
 * cada mundo la instancia con su contenido (`AnimalsExploreScene`, `FruitsExploreScene`).
 */
export class ExploreScene extends ActivityScene {
  private cards = new Map<string, CardSprite>();
  private playing = new Set<string>();
  private missing = new Set<string>();
  private controller: ExploreController | null = null;

  constructor(
    key: string,
    services: GameServices,
    private readonly items: readonly ActivityItem[],
    private readonly border: string,
    private readonly introKey?: string,
  ) {
    super(key, services);
  }

  protected build(): void {
    const { width, height } = this.scale;
    const items = this.items;
    const boxes = gridLayout(items.length, width, height, { gap: 24, margin: 16, maxSide: 220 });
    this.cards = new Map();
    items.forEach((item, i) => {
      const box = boxes[i];
      if (!box) return;
      const card = new CardSprite(this, {
        ...box,
        id: item.id,
        glyph: item.glyph,
        label: item.name,
        border: this.border,
        reducedMotion: this.reducedMotion,
        onPress: (id) => {
          void this.controller?.tap(id);
        },
      });
      if (this.playing.has(item.id)) card.setRing(true);
      if (this.missing.has(item.id)) card.markMissing();
      this.cards.set(item.id, card);
    });
    this.publishTargets(
      items.flatMap((a, i) => {
        const box = boxes[i];
        return box ? [{ id: a.id, kind: 'item' as const, ...box }] : [];
      }),
    );
  }

  protected onReady(): void {
    const view: ExploreView = {
      bounce: (id) => this.cards.get(id)?.bounce(),
      setPlaying: (id, on) => {
        if (on) this.playing.add(id);
        else this.playing.delete(id);
        this.cards.get(id)?.setRing(on);
      },
      markMissing: (id) => {
        this.missing.add(id);
        this.cards.get(id)?.markMissing();
      },
    };
    this.controller = new ExploreController({
      items: this.items,
      ...(this.introKey ? { introKey: this.introKey } : {}),
      audio: this.services.audio,
      bus: this.services.bus,
      view,
    });
    this.onCleanup(
      this.services.bus.on('cmd:activate', ({ id }) => {
        void this.controller?.tap(id);
      }),
    );
    this.controller.start();
  }

  protected onShutdown(): void {
    this.controller?.dispose();
    this.controller = null;
  }
}
