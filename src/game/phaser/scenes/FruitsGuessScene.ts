import { FEEDBACK, INSTRUCTION, instructionKeyForActivity } from '@content/rewards';
import { palette } from '@shared/tokens';
import { fruitItems } from '../../activities/content';
import type { GameServices } from '../../services';
import { GuessScene } from './GuessScene';
import { SCENE_KEYS } from './keys';

/** «¿Dónde está la fruta?»: pista grabada «Encuentra el …»; las opciones no llevan nombre. */
export class FruitsGuessScene extends GuessScene {
  constructor(services: GameServices) {
    super(SCENE_KEYS.fruitsGuess, services, fruitItems(services.catalog), palette.fruit, {
      intro: instructionKeyForActivity('fruits-guess'),
      correct: FEEDBACK.correct,
      listenAgain: INSTRUCTION.listenAgain,
      retry: FEEDBACK.retry,
    });
  }
}
