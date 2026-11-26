export const SCENE_KEYS = {
  boot: 'BootScene',
  preload: 'PreloadScene',
  main: 'MainScene',
  animalsExplore: 'AnimalsExploreScene',
  animalsGuess: 'AnimalsGuessScene',
} as const;

export const SCENE_FOR_ACTIVITY = {
  'animals-explore': SCENE_KEYS.animalsExplore,
  'animals-guess': SCENE_KEYS.animalsGuess,
} as const;
