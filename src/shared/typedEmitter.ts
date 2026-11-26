type Handler<T> = (payload: T) => void;

/**
 * Emisor de eventos tipado y sin dependencias (ni React ni Phaser).
 * `E` es el mapa evento → payload. Usa `undefined` para eventos sin datos.
 */
export class TypedEmitter<E extends object> {
  private readonly handlers = new Map<keyof E, Set<Handler<never>>>();

  on<K extends keyof E>(event: K, handler: Handler<E[K]>): () => void {
    const set = this.handlers.get(event) ?? new Set<Handler<never>>();
    set.add(handler);
    this.handlers.set(event, set);
    return () => {
      this.off(event, handler);
    };
  }

  once<K extends keyof E>(event: K, handler: Handler<E[K]>): () => void {
    const off = this.on(event, (payload) => {
      off();
      handler(payload);
    });
    return off;
  }

  off<K extends keyof E>(event: K, handler: Handler<E[K]>): void {
    const set = this.handlers.get(event);
    set?.delete(handler);
    if (set?.size === 0) this.handlers.delete(event);
  }

  emit<K extends keyof E>(event: K, payload: E[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    // Copia: un manejador puede desuscribirse mientras se emite.
    for (const h of [...set]) (h as Handler<E[K]>)(payload);
  }

  listenerCount(event?: keyof E): number {
    if (event) return this.handlers.get(event)?.size ?? 0;
    let n = 0;
    for (const set of this.handlers.values()) n += set.size;
    return n;
  }

  clear(): void {
    this.handlers.clear();
  }
}
