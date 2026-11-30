import { instructionKeyForActivity } from '@content/rewards';
import { palette } from '@shared/tokens';
import { fruitItems } from '../../activities/content';
import type { GameServices } from '../../services';
import { ExploreScene } from './ExploreScene';
import { SCENE_KEYS } from './keys';

/** «Conoce las frutas»: tocar una fruta reproduce su nombre grabado (sin onomatopeyas) y la anima. */
export class FruitsExploreScene extends ExploreScene {
  constructor(services: GameServices) {
    super(
      SCENE_KEYS.fruitsExplore,
      services,
      fruitItems(services.catalog),
      palette.fruit,
      instructionKeyForActivity('fruits-explore'),
    );
  }
}
