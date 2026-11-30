import { animalItems } from '../../activities/content';
import { instructionKeyForActivity } from '@content/rewards';
import type { GameServices } from '../../services';
import { SCENE_KEYS } from './keys';
import { MemoryScene } from './MemoryScene';

/** «Encuentra las parejas» de animals: al descubrir una carta suena su grabación. */
export class AnimalsMemoryScene extends MemoryScene {
  constructor(services: GameServices) {
    super(
      SCENE_KEYS.animalsMemory,
      services,
      animalItems(services.catalog),
      instructionKeyForActivity('animals-memory'),
    );
  }
}
