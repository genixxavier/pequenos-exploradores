import {
  EnvelopeSchema,
  MIGRATIONS,
  SAVE_SCHEMA_VERSION,
  SaveGameSchema,
  createDefaultSave,
  migrate,
  type Envelope,
  type GameSave,
  type Migration,
} from '@domain/save';
import { fnv1a } from './fnv1a';

/** Prefijo exclusivo de las claves de la app en `localStorage`. */
export const STORAGE_PREFIX = 'pequenos-exploradores:';
export const STORAGE_KEYS = {
  save: `${STORAGE_PREFIX}save`,
  backup: `${STORAGE_PREFIX}save:backup`,
  corrupt: `${STORAGE_PREFIX}save:corrupt`,
} as const;

/** Mínimo de `localStorage` que usa el servicio (permite inyectar uno falso en las pruebas). */
export interface KeyValueStore {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export type LoadStatus =
  | 'new' // no había guardado: se creó uno por defecto
  | 'loaded'
  | 'migrated'
  | 'recovered-from-backup'
  | 'reset-after-corruption' // irrecuperable: aislado en `:corrupt`, se parte de cero
  | 'read-only-future' // lo escribió una versión más nueva: no se sobrescribe
  | 'unavailable'; // `localStorage` no se puede usar: modo memoria

export type StorageMode = 'persistent' | 'memory' | 'read-only';

export interface LoadResult {
  save: GameSave;
  status: LoadStatus;
  mode: StorageMode;
}

export type SaveResult = 'saved' | 'memory' | 'invalid' | 'read-only';

export interface StorageServiceOptions {
  /** `null` si `localStorage` no está disponible (modo memoria). */
  store: KeyValueStore | null;
  /** Día actual `YYYY-MM-DD` (inyectable). */
  today: () => string;
  appVersion: string;
  migrations?: readonly Migration[];
}

type Parsed =
  | { kind: 'ok'; save: GameSave; migrated: boolean }
  | { kind: 'future'; version: number }
  | { kind: 'bad' };

/**
 * Único módulo que toca `localStorage`. Guarda un sobre versionado con hash, valida con Zod al
 * leer y al escribir, rota una copia de seguridad y NUNCA lanza: cualquier fallo de almacenamiento
 * degrada a modo memoria (DATA-MODEL §4). Solo escribe el `GameSave`: ni medios ni estados de
 * animación ni datos personales.
 */
export class StorageService {
  private modeValue: StorageMode;
  private readonly migrations: readonly Migration[];

  constructor(private readonly o: StorageServiceOptions) {
    this.modeValue = o.store ? 'persistent' : 'memory';
    this.migrations = o.migrations ?? MIGRATIONS;
  }

  get mode(): StorageMode {
    return this.modeValue;
  }

  /** Carga el guardado aplicando migraciones, backup y aislamiento de datos corruptos. */
  load(): LoadResult {
    const fresh = (status: LoadStatus): LoadResult => ({
      save: createDefaultSave(this.o.today(), this.o.appVersion),
      status,
      mode: this.modeValue,
    });
    if (!this.o.store) return fresh('unavailable');

    const raw = this.read(STORAGE_KEYS.save);
    if (raw === undefined) {
      this.modeValue = 'memory';
      return fresh('unavailable');
    }
    if (raw === null) {
      const backup = this.read(STORAGE_KEYS.backup);
      if (typeof backup === 'string') {
        const parsed = this.parse(backup);
        if (parsed.kind === 'ok') return this.ok(parsed.save, 'recovered-from-backup');
      }
      return fresh('new');
    }

    const parsed = this.parse(raw);
    if (parsed.kind === 'ok') return this.ok(parsed.save, parsed.migrated ? 'migrated' : 'loaded');
    if (parsed.kind === 'future') {
      // Escrito por una versión más nueva: se lee lo que se pueda pero nunca se sobrescribe.
      this.modeValue = 'read-only';
      return { ...fresh('read-only-future'), mode: 'read-only' };
    }

    const backup = this.read(STORAGE_KEYS.backup);
    if (typeof backup === 'string') {
      const fromBackup = this.parse(backup);
      if (fromBackup.kind === 'ok') {
        this.isolateCorrupt(raw);
        return this.ok(fromBackup.save, 'recovered-from-backup');
      }
    }
    this.isolateCorrupt(raw);
    return fresh('reset-after-corruption');
  }

  /** Guarda el estado completo. No lanza nunca. */
  save(save: GameSave): SaveResult {
    if (this.modeValue === 'read-only') return 'read-only';
    // Se valida antes de escribir: si no es válido se conserva el último guardado bueno.
    const valid = SaveGameSchema.safeParse(save);
    if (!valid.success) return 'invalid';
    const store = this.o.store;
    if (!store) return 'memory';

    try {
      const previous = store.getItem(STORAGE_KEYS.save);
      if (previous !== null && this.parse(previous).kind === 'ok')
        store.setItem(STORAGE_KEYS.backup, previous);
      const data = valid.data;
      const envelope: Envelope = {
        v: SAVE_SCHEMA_VERSION,
        savedAt: this.o.today(),
        hash: fnv1a(JSON.stringify(data)),
        data,
      };
      store.setItem(STORAGE_KEYS.save, JSON.stringify(envelope));
      this.modeValue = 'persistent';
      return 'saved';
    } catch {
      // Cuota llena, modo privado, SecurityError…: el juego sigue en memoria.
      this.modeValue = 'memory';
      return 'memory';
    }
  }

  /**
   * Reinicio: escribe `save` y elimina copias antiguas, para que el progreso borrado no
   * reaparezca desde el backup ni desde un dato aislado.
   */
  replace(save: GameSave): SaveResult {
    const wasReadOnly = this.modeValue === 'read-only';
    if (wasReadOnly) this.modeValue = this.o.store ? 'persistent' : 'memory';
    // También la clave principal: si no, `save` la rotaría a backup y el progreso borrado reaparecería.
    this.removeAll(Object.values(STORAGE_KEYS));
    const result = this.save(save);
    if (result === 'invalid' && wasReadOnly) this.modeValue = 'read-only';
    return result;
  }

  /** Borra todas las claves de la app. */
  clearAll(): void {
    this.removeAll(Object.values(STORAGE_KEYS));
  }

  private ok(save: GameSave, status: LoadStatus): LoadResult {
    return { save, status, mode: this.modeValue };
  }

  /** `undefined` = el almacenamiento lanzó; `null` = no existe la clave. */
  private read(key: string): string | null | undefined {
    try {
      return this.o.store?.getItem(key) ?? null;
    } catch {
      return undefined;
    }
  }

  private removeAll(keys: readonly string[]): void {
    for (const key of keys) {
      try {
        this.o.store?.removeItem(key);
      } catch {
        // Nada que hacer: seguimos con el resto.
      }
    }
  }

  private isolateCorrupt(raw: string): void {
    try {
      // Se aísla acotado (un guardado sano pesa < 20 KB) para diagnóstico de un adulto.
      this.o.store?.setItem(STORAGE_KEYS.corrupt, raw.slice(0, 65_536));
    } catch {
      // Si no cabe, se descarta.
    }
  }

  private parse(raw: string): Parsed {
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return { kind: 'bad' };
    }
    const env = EnvelopeSchema.safeParse(json);
    if (!env.success) return { kind: 'bad' };
    const { v, hash, data } = env.data;
    if (v > SAVE_SCHEMA_VERSION) return { kind: 'future', version: v };
    if (hash !== fnv1a(JSON.stringify(data))) return { kind: 'bad' };

    const migrated = migrate(data, v, this.migrations);
    if (!migrated.ok) return { kind: 'bad' };
    const save = SaveGameSchema.safeParse(migrated.data);
    if (!save.success) return { kind: 'bad' };
    return { kind: 'ok', save: save.data, migrated: migrated.steps > 0 };
  }
}

/** `localStorage` del navegador, o `null` si acceder a él lanza (p. ej. `SecurityError`). */
export function browserStore(): KeyValueStore | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}
