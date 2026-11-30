import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalog } from '@content/index';
import { useSaveStore } from '@state/saveStore';
import { useUiStore } from '@state/uiStore';
import { hostState } from '../helpers/fakeSceneHost';
import { resetSaveStore } from '../helpers/saveStore';
import { engine, fresh, guessSummary, memorySummary } from '../helpers/saves';
import { renderRoute, renderRouteUnlocked } from '../utils';

vi.mock('@game/PhaserGame', async () => import('../helpers/fakeSceneHost'));

const MEM_KEYS = [
  ...catalog.animals.map((a) => a.assets.sound),
  ...catalog.fruits.map((f) => f.assets.nameVoice),
];
const VOICE = [
  'fb_completed',
  'fb_great-job',
  'fb_excellent',
  'fb_amazing',
  'fb_congratulations',
  'in_next-level',
];
const ALL = [...MEM_KEYS, ...VOICE];

beforeEach(() => {
  useUiStore.setState({
    settingsOpen: false,
    activeScene: null,
    preload: 'idle',
    lastGuessSummary: null,
  });
  resetSaveStore();
  hostState.seed = 5;
});
afterEach(() => {
  vi.restoreAllMocks();
});

const activity = () => screen.getByTestId('activity');
const cardButtons = () => screen.getAllByRole('button', { name: /^Carta \d de 8$/ });
const memory = () => hostState.memory!;

/** Descubre todas las parejas (con `mistakes` comparaciones fallidas antes). */
async function solve(user: ReturnType<typeof userEvent.setup>, mistakes = 0) {
  const cards = memory().snapshot.cards;
  const pairs = new Map<string, number[]>();
  for (const c of cards) pairs.set(c.itemId, [...(pairs.get(c.itemId) ?? []), c.index]);
  const groups = [...pairs.values()] as [number, number][];
  const click = async (i: number) => {
    await user.click(screen.getByRole('button', { name: `Carta ${i + 1} de 8` }));
  };
  for (let m = 0; m < mistakes; m++) {
    await click(groups[0]![0]);
    await click(groups[1]![0]);
    await waitFor(() => {
      expect(memory().snapshot.locked).toBe(false);
    });
  }
  for (const [a, b] of groups) {
    await click(a);
    await click(b);
    await waitFor(() => {
      expect(memory().snapshot.faceUp).toEqual([]);
    });
  }
}

describe('MemoryScene (animales y frutas) en la UI', () => {
  it.each([
    ['animals', 'an_', '_onoma'],
    ['fruits', 'fr_', '_name'],
  ])(
    '%s: 8 cartas por teclado/lector, sin revelar su contenido, y suena la grabación al descubrir',
    async (world, prefix, suffix) => {
      const user = userEvent.setup();
      const { backend } = renderRoute(`/play/${world}-memory`, ALL);
      await waitFor(() => {
        expect(cardButtons()).toHaveLength(8);
      });
      for (const c of catalog.animals) expect(screen.queryByText(c.name)).toBeNull();
      const first = memory().snapshot.cards[0]!;
      await user.click(screen.getByRole('button', { name: 'Carta 1 de 8' }));
      await waitFor(() => {
        expect(backend.started).toHaveLength(1);
      });
      expect(backend.labelOf(0)).toBe(`${prefix}${first.itemId}${suffix}`);
    },
  );

  it('bloquea las cartas durante la comparación y las libera después', async () => {
    const user = userEvent.setup();
    renderRoute('/play/animals-memory', ALL);
    await waitFor(() => {
      expect(cardButtons()).toHaveLength(8);
    });
    const cards = memory().snapshot.cards;
    const other = cards.find((c) => c.itemId !== cards[0]!.itemId)!;
    await user.click(screen.getByRole('button', { name: 'Carta 1 de 8' }));
    await user.click(screen.getByRole('button', { name: `Carta ${other.index + 1} de 8` }));
    expect(memory().snapshot.locked).toBe(true);
    for (const b of cardButtons()) await user.click(b); // ráfaga durante la comparación
    expect(memory().snapshot.flips).toBe(2);
    await waitFor(() => {
      expect(memory().snapshot).toMatchObject({ locked: false, faceUp: [], failedAttempts: 1 });
    });
    await waitFor(() => {
      expect(activity()).toHaveAttribute('data-failed', '1');
    });
  });

  it('partida perfecta: final, resultado de 3 estrellas y partida guardada en la store', async () => {
    const user = userEvent.setup();
    renderRoute('/play/animals-memory', ALL);
    await waitFor(() => {
      expect(cardButtons()).toHaveLength(8);
    });
    await solve(user, 0);
    expect(await screen.findByTestId('guess-complete')).toBeInTheDocument();
    expect(activity()).toHaveAttribute('data-complete', 'true');
    expect(activity()).toHaveAttribute('data-matched', '4');

    const { lastResult, save } = useSaveStore.getState();
    expect(lastResult).toMatchObject({
      activity: 'animals-memory',
      kind: 'memory',
      stars: 3,
      failed: 0,
      pairs: 4,
      medals: ['memory-master'],
    });
    expect(save.progress.levels['animals-memory']).toMatchObject({
      stars: 3,
      bestScore: 100,
      plays: 1,
    });
    expect(save.stats.memoryGames).toBe(1);
    expect(screen.getByRole('link', { name: 'Ver resultados' })).toHaveAttribute(
      'href',
      '/results',
    );
  });

  it('con 4 fallos da 2 estrellas; «Jugar otra vez» reparte de nuevo y conserva el mejor resultado', async () => {
    const user = userEvent.setup();
    renderRoute('/play/fruits-memory', ALL);
    await waitFor(() => {
      expect(cardButtons()).toHaveLength(8);
    });
    await solve(user, 4);
    await screen.findByTestId('guess-complete');
    expect(useSaveStore.getState().lastResult).toMatchObject({ stars: 2, failed: 4 });

    await user.click(screen.getByRole('button', { name: 'Jugar otra vez' }));
    await waitFor(() => {
      expect(screen.queryByTestId('guess-complete')).toBeNull();
    });
    await solve(user, 0);
    await screen.findByTestId('guess-complete');
    const { save, lastResult } = useSaveStore.getState();
    expect(lastResult).toMatchObject({
      stars: 3,
      previousBestStars: 2,
      starsGained: 1,
      newBest: true,
    });
    expect(save.progress.levels['fruits-memory']).toMatchObject({
      stars: 3,
      plays: 2,
      completions: 2,
    });
    expect(rewardsTotal()).toBe(3);
  });
});

const rewardsTotal = () => engine.totalStars(useSaveStore.getState().save);

describe('ResultsScreen', () => {
  const setResult = (out: NonNullable<ReturnType<typeof engine.recordGuess>>) => {
    useSaveStore.setState({ save: out.save, lastResult: out.result });
  };

  it.each([
    [1, 0],
    [2, 3],
    [3, 5],
  ])('muestra %i estrella(s) animadas y su felicitación grabada', async (stars, firstTry) => {
    setResult(engine.recordGuess(fresh(), 'animals-guess', guessSummary(firstTry), '2026-11-27')!);
    const { backend } = await renderRouteUnlocked('/results', ALL);
    expect(screen.getByRole('heading', { level: 1, name: '¡Lo lograste!' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: `${stars} de 3 estrellas` })).toBeInTheDocument();
    expect(screen.getByTestId('results')).toHaveAttribute('data-stars', String(stars));
    // Animación: cada estrella ganada y el confeti están marcados como animados.
    const filled = document.querySelectorAll('[data-filled="true"][data-animated="true"]');
    expect(filled).toHaveLength(stars);
    expect(document.querySelectorAll('[data-animated="true"]').length).toBeGreaterThan(stars);

    const key = { 1: 'fb_completed', 2: 'fb_great-job', 3: 'fb_excellent' }[stars as 1 | 2 | 3];
    await waitFor(() => {
      expect(backend.labelOf(0)).toBe(key);
    });
  });

  it('muestra el total acumulado y los botones (volver a jugar la misma actividad)', () => {
    let s = fresh();
    s = engine.recordMemory(s, 'animals-memory', memorySummary(0), '2026-11-27')!.save;
    const out = engine.recordGuess(s, 'fruits-guess', guessSummary(3), '2026-11-27')!;
    setResult(out);
    renderRoute('/results', ALL);
    expect(screen.getByTestId('total-stars')).toHaveAttribute(
      'aria-label',
      '5 de 18 estrellas en total',
    );
    expect(screen.getByRole('link', { name: 'Volver a jugar' })).toHaveAttribute(
      'href',
      '/play/fruits-guess',
    );
    expect(screen.getByRole('link', { name: 'Mis medallas' })).toHaveAttribute('href', '/rewards');
    expect(screen.getByRole('link', { name: 'Ir al inicio' })).toHaveAttribute('href', '/');
  });

  it('«¡Mejor resultado!» solo cuando mejora lo que ya había', () => {
    const first = engine.recordGuess(fresh(), 'animals-guess', guessSummary(2), '2026-11-27')!;
    const better = engine.recordGuess(first.save, 'animals-guess', guessSummary(5), '2026-11-27')!;
    setResult(first);
    const a = renderRoute('/results', ALL);
    expect(screen.queryByTestId('new-best')).toBeNull(); // primera vez: no es «récord»
    a.unmount();
    setResult(better);
    renderRoute('/results', ALL);
    expect(screen.getByTestId('new-best')).toBeInTheDocument();
  });

  it('una repetición sin mejora no dice «mejor resultado» ni suma estrellas', () => {
    const first = engine.recordGuess(fresh(), 'animals-guess', guessSummary(5), '2026-11-27')!;
    const again = engine.recordGuess(first.save, 'animals-guess', guessSummary(5), '2026-11-27')!;
    setResult(again);
    renderRoute('/results', ALL);
    expect(screen.queryByTestId('new-best')).toBeNull();
    expect(screen.getByTestId('results')).toHaveAttribute('data-total-stars', '3');
  });

  it('las medallas nuevas se anuncian y suena la felicitación de medalla tras la de estrellas', async () => {
    setResult(engine.recordGuess(fresh(), 'animals-guess', guessSummary(5), '2026-11-27')!);
    const { backend } = await renderRouteUnlocked('/results', ALL);
    const list = screen.getByRole('list', { name: 'Medallas nuevas' });
    expect(within(list).getByLabelText('Medalla nueva: Oído de oro')).toBeInTheDocument();
    // Secuencia: estrellas → medalla nueva → invitación al siguiente nivel.
    const sequence = ['fb_excellent', 'fb_congratulations', 'in_next-level'];
    for (const [i, key] of sequence.entries()) {
      await waitFor(() => {
        expect(backend.started).toHaveLength(i + 1);
      });
      expect(backend.labelOf(i)).toBe(key);
      act(() => {
        backend.started[i]?.end();
      });
    }
  });

  it('sin medallas nuevas no hay lista de medallas', () => {
    setResult(engine.recordGuess(fresh(), 'animals-guess', guessSummary(1), '2026-11-27')!);
    renderRoute('/results', ALL);
    expect(screen.queryByRole('list', { name: 'Medallas nuevas' })).toBeNull();
  });

  it('si faltan las grabaciones no suena nada y la pantalla funciona', () => {
    setResult(engine.recordGuess(fresh(), 'animals-guess', guessSummary(5), '2026-11-27')!);
    const { backend } = renderRoute('/results', []);
    expect(screen.getByTestId('results')).toBeInTheDocument();
    expect(backend.started).toHaveLength(0);
  });

  it('al salir se corta la voz', async () => {
    setResult(engine.recordGuess(fresh(), 'animals-guess', guessSummary(5), '2026-11-27')!);
    const { backend, router } = await renderRouteUnlocked('/results', ALL);
    await waitFor(() => {
      expect(backend.live).toHaveLength(1);
    });
    await act(async () => {
      await router.navigate('/worlds');
    });
    await waitFor(() => {
      expect(backend.live).toHaveLength(0);
    });
  });
});

describe('RewardsScreen', () => {
  it('muestra las seis medallas, las ganadas con su nombre y las estrellas acumuladas', () => {
    let s = fresh();
    s = engine.recordGuess(s, 'animals-guess', guessSummary(5), '2026-11-27')!.save;
    s = engine.recordMemory(s, 'fruits-memory', memorySummary(0), '2026-11-27')!.save;
    useSaveStore.setState({ save: s });
    renderRoute('/rewards', ALL);
    const list = screen.getByRole('list', { name: 'Medallas' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(within(list).getByLabelText('Medalla ganada: Oído de oro')).toBeInTheDocument();
    expect(within(list).getByLabelText('Medalla ganada: Gran memoria')).toBeInTheDocument();
    expect(within(list).getAllByLabelText('Medalla por ganar')).toHaveLength(4);
    expect(screen.getByLabelText('6 de 18 estrellas')).toBeInTheDocument();
  });

  it('tocar una medalla ganada reproduce la felicitación grabada; las no ganadas no son botones', async () => {
    const user = userEvent.setup();
    const s = engine.recordGuess(fresh(), 'animals-guess', guessSummary(5), '2026-11-27')!.save;
    useSaveStore.setState({ save: s });
    const { backend } = renderRoute('/rewards', ALL);
    expect(screen.getAllByRole('button', { name: /Escuchar felicitación/ })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Escuchar felicitación: Oído de oro' }));
    await waitFor(() => {
      expect(backend.labelOf(0)).toBe('fb_congratulations');
    });
  });

  it('las medallas ganadas no se pierden al jugar peor (consistencia del progreso)', () => {
    let s = engine.recordGuess(fresh(), 'animals-guess', guessSummary(5), '2026-11-27')!.save;
    s = engine.recordGuess(s, 'animals-guess', guessSummary(0, 5, 9), '2026-11-28')!.save;
    useSaveStore.setState({ save: s });
    renderRoute('/rewards', ALL);
    expect(screen.getByLabelText('Medalla ganada: Oído de oro')).toBeInTheDocument();
    expect(screen.getByLabelText('3 de 18 estrellas')).toBeInTheDocument();
  });
});

describe('nivel de memoria en la selección de actividades', () => {
  it('enlaza a la memoria de cada mundo y muestra sus estrellas guardadas', () => {
    let s = engine.recordMemory(fresh(), 'animals-memory', memorySummary(5), '2026-11-27')!.save;
    s = engine.recordMemory(s, 'fruits-memory', memorySummary(0), '2026-11-27')!.save;
    useSaveStore.setState({ save: s });
    const a = renderRoute('/worlds/animals');
    expect(screen.getByRole('link', { name: /Memoria.*2 de 3 estrellas/ })).toHaveAttribute(
      'href',
      '/play/animals-memory',
    );
    a.unmount();
    renderRoute('/worlds/fruits');
    expect(screen.getByRole('link', { name: /Memoria.*3 de 3 estrellas/ })).toHaveAttribute(
      'href',
      '/play/fruits-memory',
    );
  });
});
