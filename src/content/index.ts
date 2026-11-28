import animalsJson from '@data/es/animals.json';
import fruitsJson from '@data/es/fruits.json';
import rewardsJson from '@data/es/rewards.json';
import { parseCatalog } from './catalog';

export * from './catalog';
export * from './rewards';
export * from './schema';

/** Catálogo empaquetado en el build y validado al arrancar. Falla en alto si el JSON es inválido. */
export const catalog = parseCatalog({
  animals: animalsJson,
  fruits: fruitsJson,
  rewards: rewardsJson,
});
