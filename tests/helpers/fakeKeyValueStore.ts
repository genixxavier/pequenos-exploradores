import type { KeyValueStore } from '@infra/storage/StorageService';

/** `localStorage` en memoria con fallos programables. */
export class FakeKeyValueStore implements KeyValueStore {
  readonly data = new Map<string, string>();
  /** Si es true, `setItem` lanza como `QuotaExceededError`. */
  failWrites = false;
  /** Si es true, `getItem` lanza como `SecurityError`. */
  failReads = false;
  /** Cuenta de escrituras, para comprobar el debounce. */
  writes = 0;

  getItem(key: string): string | null {
    if (this.failReads) throw new DOMException('denegado', 'SecurityError');
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new DOMException('cuota', 'QuotaExceededError');
    this.writes += 1;
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  keys(): string[] {
    return [...this.data.keys()].sort();
  }
}
