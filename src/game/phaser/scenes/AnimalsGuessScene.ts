import { FEEDBACK, INSTRUCTION, instructionKeyForActivity } from '@content/rewards';
import { palette } from '@shared/tokens';
import { animalItems } from '../../activities/content';
import type { GameServices } from '../../services';
import { GuessScene } from './GuessScene';
import { SCENE_KEYS } from './keys';

/** «¿Quién hace ese sonido?»: la pista es solo la onomatopeya grabada del animal. */
export class AnimalsGuessScene extends GuessScene {
  constructor(services: GameServices) {
    super(SCENE_KEYS.animalsGuess, services, animalItems(services.catalog), palette.sound, {
      intro: instructionKeyForActivity('animals-guess'),
      correct: FEEDBACK.correct,
      listenAgain: INSTRUCTION.listenAgain,
      retry: FEEDBACK.retry,
    });
  }
}
