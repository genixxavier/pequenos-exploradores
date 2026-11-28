export const SCENE_KEYS = {
  boot: 'BootScene',
  preload: 'PreloadScene',
  main: 'MainScene',
  animalsExplore: 'AnimalsExploreScene',
  animalsGuess: 'AnimalsGuessScene',
  fruitsExplore: 'FruitsExploreScene',
  fruitsGuess: 'FruitsGuessScene',
  animalsMemory: 'AnimalsMemoryScene',
  fruitsMemory: 'FruitsMemoryScene',
} as const;

export const SCENE_FOR_ACTIVITY = {
  'animals-explore': SCENE_KEYS.animalsExplore,
  'animals-guess': SCENE_KEYS.animalsGuess,
  'fruits-explore': SCENE_KEYS.fruitsExplore,
  'fruits-guess': SCENE_KEYS.fruitsGuess,
  'animals-memory': SCENE_KEYS.animalsMemory,
  'fruits-memory': SCENE_KEYS.fruitsMemory,
} as const;
