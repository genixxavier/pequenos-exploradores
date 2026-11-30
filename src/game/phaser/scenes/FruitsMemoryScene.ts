import { fruitItems } from '../../activities/content';
import { instructionKeyForActivity } from '@content/rewards';
import type { GameServices } from '../../services';
import { SCENE_KEYS } from './keys';
import { MemoryScene } from './MemoryScene';

/** «Encuentra las parejas» de fruits: al descubrir una carta suena su grabación. */
export class FruitsMemoryScene extends MemoryScene {
  constructor(services: GameServices) {
    super(
      SCENE_KEYS.fruitsMemory,
      services,
      fruitItems(services.catalog),
      instructionKeyForActivity('fruits-memory'),
    );
  }
}
