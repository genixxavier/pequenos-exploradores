import type { Catalog } from '@content/catalog';
import { FEEDBACK, INSTRUCTION, instructionKeyForActivity } from '@content/rewards';
import { fruitGlyphOf, glyphOf } from '@shared/placeholderArt';

/**
 * Lo que los motores de «explora» y «adivina» necesitan de un elemento, sea animal o fruta.
 * Así la lógica se escribe una sola vez y cada mundo solo aporta su contenido.
 */
export interface ActivityItem {
  id: string;
  /** Nombre visible (solo en «explora»; en «adivina» nunca se muestra). */
  name: string;
  /** Grupo de «parecido»: las opciones de una pregunta son de grupos distintos. */
  group: string;
  /** Arte provisional. */
  glyph: string;
  /** Grabación al tocar en «explora»: onomatopeya (animal) o nombre hablado (fruta). */
  exploreKey: string;
  /** Pista grabada de «adivina»: onomatopeya (animal) o «Encuentra el …» (fruta). */
  promptKey: string;
  /** Grabaciones tras acertar, en orden. */
  rewardKeys: readonly string[];
}

export const animalItems = (catalog: Catalog): ActivityItem[] =>
  catalog.animals.map((a) => ({
    id: a.id,
    name: a.name,
    group: a.soundFamily,
    glyph: glyphOf(a.id),
    exploreKey: a.assets.sound,
    promptKey: a.assets.sound,
    // «¡Es la vaca! ¡Muuu!»: la onomatopeya y después el nombre.
    rewardKeys: [a.assets.sound, a.assets.nameVoice],
  }));

/** Las frutas NO tienen onomatopeya: solo se usan nombre y narraciones grabadas. */
export const fruitItems = (catalog: Catalog): ActivityItem[] =>
  catalog.fruits.map((f) => {
    const narration = f.assets.narrations.find((n) => n.type === 'A');
    return {
      id: f.id,
      name: f.name,
      group: f.color,
      glyph: fruitGlyphOf(f.id),
      exploreKey: f.assets.nameVoice,
      promptKey: narration?.voice ?? f.assets.nameVoice,
      rewardKeys: [f.assets.nameVoice],
    };
  });

/**
 * Grabaciones que necesita una actividad (se precargan solo estas, no las 70 del catálogo):
 * menos espera antes de jugar y menos decodificación en tablets lentas. Las felicitaciones de
 * Resultados se cargan al llegar a esa pantalla.
 */
export function audioKeysForActivity(catalog: Catalog, activity: string): string[] {
  const items = activity.startsWith('fruits') ? fruitItems(catalog) : animalItems(catalog);
  const cues = [instructionKeyForActivity(activity)];
  if (activity.endsWith('-guess'))
    cues.push(FEEDBACK.correct, FEEDBACK.retry, INSTRUCTION.listenAgain);
  return [
    ...new Set([...cues, ...items.flatMap((i) => [i.exploreKey, i.promptKey, ...i.rewardKeys])]),
  ];
}
