import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GuessSummary } from '@domain/index';
import { STORAGE_KEYS, StorageService } from '@infra/storage';
import { setupPersistence, type Persistence } from '@state/persistence';
import { useSaveStore } from '@state/saveStore';
import { FakeKeyValueStore } from '../helpers/fakeKeyValueStore';
import { resetSaveStore } from '../helpers/saveStore';

const svc = (store: FakeKeyValueStore | null) =>
  new StorageService({ store, today: () => '2026-11-27', appVersion: '0.1.0' });

const summary = (firstTry: number, ids = ['dog', 'cat', 'cow', 'duck', 'pig']): GuessSummary => ({
  total: 5,
  solved: 5,
  firstTryCorrect: firstTry,
  wrongAttempts: 5 - firstTry,
  completed: true,
  questions: ids.map((targetId, i) => ({
    targetId,
    wrongIds: [],
    solved: true,
    firstTry: i < firstTry,
  })),
});

const stored = (store: FakeKeyValueStore) =>
  store.data.has(STORAGE_KEYS.save)
    ? (
        JSON.parse(store.data.get(STORAGE_KEYS.save) ?? '') as {
          data: ReturnType<typeof useSaveStore.getState>['save'];
        }
      ).data
    : null;

let live: Persistence | null = null;
const boot = (store: FakeKeyValueStore | null, debounceMs = 500) => {
  live = setupPersistence(svc(store), { debounceMs });
  return live;
};

beforeEach(() => {
  vi.useFakeTimers();
  resetSaveStore();
});
afterEach(() => {
  live?.dispose();
  live = null;
  vi.useRealTimers();
});

describe('persistencia: Zustand ⇄ StorageService', () => {
  it('hidrata la store desde lo guardado al arrancar', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    useSaveStore.getState().updateSettings({ narration: false, masterVolume: 0.2 });
    live?.flush();
    live?.dispose();

    resetSaveStore(); // «recargar»: la store vuelve a estar vacía
    expect(useSaveStore.getState().save.settings.narration).toBe(true);
    boot(store);
    expect(useSaveStore.getState().save.settings).toMatchObject({
      narration: false,
      masterVolume: 0.2,
    });
    expect(useSaveStore.getState().storage).toEqual({ status: 'loaded', mode: 'persistent' });
  });

  it('un cambio de configuración se guarda con debounce de 500 ms (una sola escritura)', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    const s = useSaveStore.getState();
    s.updateSettings({ masterVolume: 0.1 });
    s.updateSettings({ masterVolume: 0.2 });
    s.updateSettings({ masterVolume: 0.3 });
    vi.advanceTimersByTime(499);
    expect(store.writes).toBe(0);
    vi.advanceTimersByTime(2);
    expect(store.writes).toBe(1);
    expect(stored(store)?.settings.masterVolume).toBe(0.3);
  });

  it('terminar una partida guarda AL INSTANTE (sin esperar al debounce)', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    useSaveStore.getState().finishGuess('animals-guess', summary(5));
    expect(store.writes).toBe(1);
    const saved = stored(store);
    expect(saved?.progress.levels['animals-guess']).toMatchObject({ stars: 3, bestScore: 5 });
    expect(saved?.recentSessions).toHaveLength(1);
    expect(saved?.medals.map((a) => a.id)).toContain('sharp-ears');
  });

  it('salir de «explora» tras tocar algo guarda; sin tocar nada no escribe', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    useSaveStore.getState().finishExplore('animals-explore');
    expect(store.writes).toBe(0);
    useSaveStore.getState().discover('animals', 'dog');
    useSaveStore.getState().finishExplore('animals-explore');
    expect(store.writes).toBe(1);
    expect(stored(store)?.stats.exploreSessions).toBe(1);
  });

  it('guarda al ocultar la app (visibilitychange) y en pagehide, aunque falte el debounce', () => {
    const store = new FakeKeyValueStore();
    const doc = new EventTarget() as unknown as Document & { visibilityState: string };
    const win = new EventTarget() as unknown as Window;
    Object.assign(doc, { visibilityState: 'visible' });
    live = setupPersistence(svc(store), { doc, win });

    useSaveStore.getState().updateSettings({ music: true });
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(store.writes).toBe(0); // visible: nada

    Object.assign(doc, { visibilityState: 'hidden' });
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(store.writes).toBe(1);

    useSaveStore.getState().updateSettings({ music: false });
    win.dispatchEvent(new Event('pagehide'));
    expect(stored(store)?.settings.music).toBe(false);
  });

  it('flush sin cambios pendientes no escribe', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    live?.flush();
    expect(store.writes).toBe(0);
  });

  it('el progreso completo sobrevive a una recarga', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    const s = useSaveStore.getState();
    s.discover('fruits', 'mango');
    s.finishGuess('fruits-guess', summary(4, ['apple', 'grape', 'pear', 'mango', 'papaya']));
    s.updateSettings({ animalSounds: false });
    live?.flush();
    const before = useSaveStore.getState().save;
    live?.dispose();

    resetSaveStore();
    boot(store);
    expect(useSaveStore.getState().save).toEqual(before);
  });

  it('descarta del guardado elementos que ya no existen en el catálogo', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    useSaveStore.getState().discover('animals', 'dragon');
    useSaveStore.getState().discover('animals', 'dog');
    live?.flush();
    live?.dispose();
    resetSaveStore();
    boot(store);
    expect(useSaveStore.getState().save.progress.discovered.animals).toEqual(['dog']);
  });

  it('recentSessions se limita a 30 también en lo guardado', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    for (let i = 0; i < 40; i++)
      useSaveStore.getState().finishGuess('animals-guess', summary(i % 6));
    expect(stored(store)?.recentSessions).toHaveLength(30);
    expect(stored(store)?.stats.roundsPlayed).toBe(40);
  });
});

describe('persistencia: errores', () => {
  it('sin almacenamiento el juego sigue: modo memoria y sin excepciones', () => {
    boot(null);
    expect(useSaveStore.getState().storage.mode).toBe('memory');
    expect(() => {
      useSaveStore.getState().finishGuess('animals-guess', summary(3));
    }).not.toThrow();
    expect(useSaveStore.getState().save.stats.roundsPlayed).toBe(1);
  });

  it('cuota llena al guardar: modo memoria, el progreso sigue en la store; al liberarse vuelve a persistente', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    store.failWrites = true;
    useSaveStore.getState().finishGuess('animals-guess', summary(3));
    expect(useSaveStore.getState().storage.mode).toBe('memory');
    expect(useSaveStore.getState().save.stats.roundsPlayed).toBe(1);

    store.failWrites = false;
    useSaveStore.getState().finishGuess('animals-guess', summary(4));
    expect(useSaveStore.getState().storage.mode).toBe('persistent');
    expect(stored(store)?.stats.roundsPlayed).toBe(2);
  });

  it('JSON corrupto al arrancar: la store queda usable y con el estado de recuperación', () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.save, '{ roto');
    boot(store);
    expect(useSaveStore.getState().storage.status).toBe('reset-after-corruption');
    expect(useSaveStore.getState().save.stats.roundsPlayed).toBe(0);
    expect(store.data.get(STORAGE_KEYS.corrupt)).toBe('{ roto');
    useSaveStore.getState().finishGuess('animals-guess', summary(5));
    expect(stored(store)?.stats.roundsPlayed).toBe(1);
  });

  it('versión futura: no se sobrescribe aunque se juegue', () => {
    const store = new FakeKeyValueStore();
    const future = JSON.stringify({ v: 9, savedAt: '2027-01-01', hash: 'x', data: {} });
    store.data.set(STORAGE_KEYS.save, future);
    boot(store);
    expect(useSaveStore.getState().storage.mode).toBe('read-only');
    useSaveStore.getState().finishGuess('animals-guess', summary(5));
    useSaveStore.getState().updateSettings({ music: true });
    vi.advanceTimersByTime(1000);
    expect(store.data.get(STORAGE_KEYS.save)).toBe(future);
  });
});

describe('reinicio de progreso', () => {
  it('borra progreso, logros, estadísticas y sesiones, conserva la configuración y elimina copias', () => {
    const store = new FakeKeyValueStore();
    boot(store);
    const s = useSaveStore.getState();
    s.updateSettings({ narration: false, masterVolume: 0.9 });
    s.discover('animals', 'dog');
    s.finishGuess('animals-guess', summary(5));
    s.finishGuess('animals-guess', summary(4));
    expect(store.data.has(STORAGE_KEYS.backup)).toBe(true);
    const created = useSaveStore.getState().save.createdDay;

    useSaveStore.getState().resetProgress();
    const after = useSaveStore.getState().save;
    expect(after.stats.roundsPlayed).toBe(0);
    expect(after.medals).toEqual([]);
    expect(after.recentSessions).toEqual([]);
    expect(after.progress.discovered).toEqual({ animals: [], fruits: [] });
    expect(after.progress.levels['animals-guess'].stars).toBe(0);
    expect(after.settings).toMatchObject({ narration: false, masterVolume: 0.9 });
    expect(after.createdDay).toBe(created);

    expect(store.data.has(STORAGE_KEYS.backup)).toBe(false);
    expect(stored(store)?.stats.roundsPlayed).toBe(0);

    live?.dispose();
    resetSaveStore();
    boot(store);
    expect(useSaveStore.getState().save.stats.roundsPlayed).toBe(0);
    expect(useSaveStore.getState().save.settings.narration).toBe(false);
  });
});
