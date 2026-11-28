import type { GameSave, Settings } from './schema';

const withDay = (save: GameSave, day: string): GameSave => ({ ...save, updatedDay: day });

export function updateSettings(save: GameSave, patch: Partial<Settings>, day: string): GameSave {
  const settings = { ...save.settings, ...patch };
  const v = settings.masterVolume;
  settings.masterVolume = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.6;
  return withDay({ ...save, settings }, day);
}

/** Quita del guardado ids que ya no existen en el catálogo (invariante: descubiertos ⊆ catálogo). */
export function pruneUnknown(
  save: GameSave,
  known: { animals: ReadonlySet<string>; fruits: ReadonlySet<string> },
): GameSave {
  const animals = save.progress.discovered.animals.filter((id) => known.animals.has(id));
  const fruits = save.progress.discovered.fruits.filter((id) => known.fruits.has(id));
  if (
    animals.length === save.progress.discovered.animals.length &&
    fruits.length === save.progress.discovered.fruits.length
  )
    return save;
  return { ...save, progress: { ...save.progress, discovered: { animals, fruits } } };
}
