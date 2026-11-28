import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalog } from '@content/index';
import { STORAGE_KEYS, StorageService } from '@infra/storage';
import { setupPersistence, type Persistence } from '@state/persistence';
import { useSaveStore } from '@state/saveStore';
import { useUiStore } from '@state/uiStore';
import { FakeKeyValueStore } from '../helpers/fakeKeyValueStore';
import { resetSaveStore } from '../helpers/saveStore';
import { renderRoute } from '../utils';

vi.mock('@game/PhaserGame', async () => import('../helpers/fakeSceneHost'));

const svc = (store: FakeKeyValueStore | null) =>
  new StorageService({ store, today: () => '2026-11-27', appVersion: '0.1.0' });

const savedOf = (store: FakeKeyValueStore) =>
  JSON.parse(store.data.get(STORAGE_KEYS.save) ?? 'null') as {
    data: ReturnType<typeof useSaveStore.getState>['save'];
  } | null;

let live: Persistence | null = null;
const boot = (store: FakeKeyValueStore | null) => {
  live = setupPersistence(svc(store), { debounceMs: 500 });
};

beforeEach(() => {
  useUiStore.setState({
    settingsOpen: false,
    activeScene: null,
    preload: 'idle',
    lastGuessSummary: null,
  });
  resetSaveStore();
});
afterEach(() => {
  live?.dispose();
  live = null;
  vi.useRealTimers();
});

const ALL = [...catalog.fruits.flatMap((f) => [f.assets.nameVoice, `fr_${f.id}_nA`])];

describe('Configuración persistente', () => {
  it('un cambio en la modal se guarda y sobrevive a una recarga', async () => {
    const store = new FakeKeyValueStore();
    boot(store);
    const user = userEvent.setup();
    const first = renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
    const dialog = screen.getByRole('dialog', { name: 'Configuración' });
    await user.click(within(dialog).getByRole('switch', { name: 'Música ambiental' }));
    await user.click(within(dialog).getByRole('switch', { name: 'Narraciones' }));
    live?.flush();
    expect(savedOf(store)?.data.settings).toMatchObject({ music: true, narration: false });

    // «Recargar»: todo el estado en memoria se pierde y se vuelve a cargar de localStorage.
    first.unmount();
    live?.dispose();
    resetSaveStore();
    useUiStore.setState({ settingsOpen: false });
    boot(store);
    renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
    const again = screen.getByRole('dialog', { name: 'Configuración' });
    expect(within(again).getByRole('switch', { name: 'Música ambiental' })).toBeChecked();
    expect(within(again).getByRole('switch', { name: 'Narraciones' })).not.toBeChecked();
  });

  it('con el debounce, el volumen se guarda a los 500 ms', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const store = new FakeKeyValueStore();
    boot(store);
    act(() => {
      useSaveStore.getState().updateSettings({ masterVolume: 0.25 });
    });
    expect(savedOf(store)).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    expect(savedOf(store)?.data.settings.masterVolume).toBe(0.25);
  });
});

describe('Reinicio de progreso con confirmación', () => {
  const withProgress = () => {
    const s = useSaveStore.getState();
    s.discover('animals', 'dog');
    s.finishGuess('animals-guess', {
      total: 5,
      solved: 5,
      firstTryCorrect: 5,
      wrongAttempts: 0,
      completed: true,
      questions: ['dog', 'cat', 'cow', 'duck', 'pig'].map((targetId) => ({
        targetId,
        wrongIds: [],
        solved: true,
        firstTry: true,
      })),
    });
  };

  it('pide confirmación; «Cancelar» no borra nada', async () => {
    const store = new FakeKeyValueStore();
    boot(store);
    withProgress();
    const user = userEvent.setup();
    renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
    await user.click(screen.getByRole('button', { name: 'Reiniciar progreso' }));

    const confirm = screen.getByRole('dialog', { name: '¿Borrar todo el progreso?' });
    expect(confirm).toBeInTheDocument();
    expect(useSaveStore.getState().save.stats.roundsPlayed).toBe(1); // aún no se borra
    await user.click(within(confirm).getByRole('button', { name: 'Cancelar' }));

    expect(useSaveStore.getState().save.stats.roundsPlayed).toBe(1);
    expect(savedOf(store)?.data.stats.roundsPlayed).toBe(1);
    expect(screen.getByRole('dialog', { name: 'Configuración' })).toBeInTheDocument();
  });

  it('«Sí, borrar» reinicia progreso y estrellas, conserva la configuración y lo persiste', async () => {
    const store = new FakeKeyValueStore();
    boot(store);
    useSaveStore.getState().updateSettings({ music: true });
    withProgress();
    expect(savedOf(store)?.data.progress.levels['animals-guess'].stars).toBe(3);

    const user = userEvent.setup();
    renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
    await user.click(screen.getByRole('button', { name: 'Reiniciar progreso' }));
    await user.click(screen.getByRole('button', { name: 'Sí, borrar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    const after = useSaveStore.getState().save;
    expect(after.stats.roundsPlayed).toBe(0);
    expect(after.progress.levels['animals-guess'].stars).toBe(0);
    expect(after.settings.music).toBe(true);
    expect(savedOf(store)?.data.stats.roundsPlayed).toBe(0);
    expect(store.data.has(STORAGE_KEYS.backup)).toBe(false);
  });

  it('Esc en la confirmación vuelve a la configuración sin borrar', async () => {
    const store = new FakeKeyValueStore();
    boot(store);
    withProgress();
    const user = userEvent.setup();
    renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
    await user.click(screen.getByRole('button', { name: 'Reiniciar progreso' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Configuración' })).toBeInTheDocument();
    expect(useSaveStore.getState().save.stats.roundsPlayed).toBe(1);
  });
});

describe('Avisos para adultos según el estado del almacenamiento', () => {
  const open = async () => {
    const user = userEvent.setup();
    renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
  };

  it('sin problemas no hay aviso', async () => {
    boot(new FakeKeyValueStore());
    await open();
    expect(screen.queryByTestId('storage-notice')).toBeNull();
  });

  it('sin localStorage avisa de que no se podrá guardar', async () => {
    boot(null);
    await open();
    expect(screen.getByTestId('storage-notice')).toHaveTextContent(/No se puede guardar/);
  });

  it('JSON corrupto: avisa de que se empezó de cero', async () => {
    const store = new FakeKeyValueStore();
    store.data.set(STORAGE_KEYS.save, '{ roto');
    boot(store);
    await open();
    expect(screen.getByTestId('storage-notice')).toHaveTextContent(/dañado.*de cero/);
  });

  it('recuperado del backup: lo indica', async () => {
    const store = new FakeKeyValueStore();
    boot(store);
    useSaveStore.getState().discover('animals', 'dog');
    live?.flush();
    useSaveStore.getState().updateSettings({ music: true });
    live?.flush();
    live?.dispose();
    store.data.set(STORAGE_KEYS.save, 'basura');
    resetSaveStore();
    boot(store);
    await open();
    expect(screen.getByTestId('storage-notice')).toHaveTextContent(/copia de seguridad/);
  });

  it('cuota llena durante el juego: aparece el aviso', async () => {
    const store = new FakeKeyValueStore();
    boot(store);
    store.failWrites = true;
    act(() => {
      useSaveStore.getState().finishExplore('animals-explore');
      useSaveStore.getState().discover('animals', 'dog');
      useSaveStore.getState().finishExplore('animals-explore');
    });
    await open();
    expect(screen.getByTestId('storage-notice')).toHaveTextContent(/No se puede guardar/);
  });

  it('versión futura: avisa de solo lectura', async () => {
    const store = new FakeKeyValueStore();
    store.data.set(
      STORAGE_KEYS.save,
      JSON.stringify({ v: 9, savedAt: '2030-01-01', hash: 'x', data: {} }),
    );
    boot(store);
    await open();
    expect(screen.getByTestId('storage-notice')).toHaveTextContent(/versión más nueva/);
  });
});

describe('Las actividades guardan el progreso (UI → eventos → store → localStorage)', () => {
  it('«explora frutas»: tocar descubre y al salir se guarda la sesión', async () => {
    const store = new FakeKeyValueStore();
    boot(store);
    const user = userEvent.setup();
    const { router } = renderRoute('/play/fruits-explore', ALL);
    for (const name of ['Manzana', 'Plátano', 'Naranja', 'Fresa']) {
      await user.click(await screen.findByRole('button', { name: `Escuchar ${name}` }));
    }
    await waitFor(() => {
      expect(useSaveStore.getState().save.progress.discovered.fruits).toHaveLength(4);
    });
    expect(savedOf(store)).toBeNull(); // los descubrimientos esperan al debounce / al salir

    await act(async () => {
      await router.navigate('/worlds/fruits');
    });
    const saved = savedOf(store)?.data;
    expect(saved?.progress.discovered.fruits).toEqual(['apple', 'banana', 'orange', 'strawberry']);
    expect(saved?.progress.levels['fruits-explore']).toMatchObject({
      stars: 1,
      bestScore: 4,
      plays: 1,
    });
    expect(saved?.recentSessions).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Explora.*1 de 3 estrellas/ })).toBeInTheDocument();
  });

  it('«adivina frutas» completa: guarda al finalizar y las estrellas se ven tras recargar', async () => {
    const store = new FakeKeyValueStore();
    boot(store);
    const user = userEvent.setup();
    const { backend, unmount } = renderRoute('/play/fruits-guess', ALL);
    const timer = setInterval(() => {
      for (const v of backend.started) v.end();
    }, 15);
    const promptId = () =>
      backend.started
        .map((_, i) => backend.labelOf(i) ?? '')
        .filter((k) => k.endsWith('_nA'))
        .at(-1)
        ?.replace(/^fr_|_nA$/g, '');
    for (let q = 1; q <= 5; q++) {
      await waitFor(() => {
        expect(screen.getByTestId('activity')).toHaveAttribute('data-question', String(q));
      });
      await waitFor(() => {
        expect(promptId()).toBeDefined();
      });
      const target = promptId();
      const btn = screen
        .getAllByRole('button', { name: /^Opción \d de 3$/ })
        .find((b) => b.getAttribute('data-target') === target);
      await user.click(btn!);
      await waitFor(() => {
        expect(screen.getByTestId('activity')).toHaveAttribute('data-solved', String(q));
      });
    }
    await screen.findByTestId('guess-complete');
    clearInterval(timer);

    const saved = savedOf(store)?.data; // guardado inmediato al terminar
    expect(saved?.stats.roundsPlayed).toBe(1);
    expect(saved?.progress.levels['fruits-guess']).toMatchObject({
      stars: 3,
      bestScore: 5,
      completions: 1,
    });
    expect(saved?.medals.map((a) => a.id)).toContain('fruit-finder');
    expect(saved?.recentSessions).toHaveLength(1);
    expect(saved?.progress.discovered.fruits).toEqual([]); // adivina no descubre: solo explora

    unmount();
    live?.dispose();
    resetSaveStore();
    boot(store);
    renderRoute('/worlds/fruits');
    expect(screen.getByRole('link', { name: /Adivina.*3 de 3 estrellas/ })).toBeInTheDocument();
  });
});
