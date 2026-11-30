import { instructionKeyForActivity } from '@content/rewards';
import { palette } from '@shared/tokens';
import { animalItems } from '../../activities/content';
import type { GameServices } from '../../services';
import { ExploreScene } from './ExploreScene';
import { SCENE_KEYS } from './keys';

/** «Conoce a los animales»: tocar un animal reproduce su onomatopeya grabada y lo anima. */
export class AnimalsExploreScene extends ExploreScene {
  constructor(services: GameServices) {
    super(
      SCENE_KEYS.animalsExplore,
      services,
      animalItems(services.catalog),
      palette.nature,
      instructionKeyForActivity('animals-explore'),
    );
  }
}
