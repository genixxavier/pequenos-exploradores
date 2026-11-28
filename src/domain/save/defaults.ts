import { SAVE_SCHEMA_VERSION, SaveGameSchema, type GameSave } from './schema';

/** Guardado inicial: todo valor sale de los `default` del esquema (una sola fuente). */
export function createDefaultSave(day: string, appVersion: string): GameSave {
  return SaveGameSchema.parse({
    schemaVersion: SAVE_SCHEMA_VERSION,
    appVersion,
    createdDay: day,
    updatedDay: day,
  });
}
