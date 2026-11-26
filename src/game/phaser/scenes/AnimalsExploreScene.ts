import { palette } from '@shared/tokens';
import { ExploreController, type ExploreView } from '../../activities/ExploreController';
import type { GameServices } from '../../services';
import { ActivityScene } from '../ActivityScene';
import { CardSprite } from '../CardSprite';
import { gridLayout } from '../layout';
import { SCENE_KEYS } from './keys';

/** «Conoce a los animales»: tocar un animal reproduce su onomatopeya grabada y lo anima. */
export class AnimalsExploreScene extends ActivityScene {
  private cards = new Map<string, CardSprite>();
  private playing = new Set<string>();
  private missing = new Set<string>();
  private controller: ExploreController | null = null;

  constructor(services: GameServices) {
    super(SCENE_KEYS.animalsExplore, services);
  }

  protected build(): void {
    const { width, height } = this.scale;
    const animals = this.services.catalog.animals;
    const boxes = gridLayout(animals.length, width, height, { gap: 24, margin: 16, maxSide: 220 });
    this.cards = new Map();
    animals.forEach((animal, i) => {
      const box = boxes[i];
      if (!box) return;
      const card = new CardSprite(this, {
        ...box,
        id: animal.id,
        label: animal.name,
        border: palette.nature,
        reducedMotion: this.reducedMotion,
        onPress: (id) => {
          void this.controller?.tap(id);
        },
      });
      if (this.playing.has(animal.id)) card.setRing(true);
      if (this.missing.has(animal.id)) card.markMissing();
      this.cards.set(animal.id, card);
    });
    this.publishTargets(
      animals.flatMap((a, i) => {
        const box = boxes[i];
        return box ? [{ id: a.id, kind: 'animal' as const, ...box }] : [];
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
      animals: this.services.catalog.animals,
      audio: this.services.audio,
      bus: this.services.bus,
      view,
    });
    this.onCleanup(
      this.services.bus.on('cmd:activate', ({ id }) => {
        void this.controller?.tap(id);
      }),
    );
  }

  protected onShutdown(): void {
    this.controller?.dispose();
    this.controller = null;
  }
}
