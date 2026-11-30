import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalog } from '@content/index';
import { useSaveStore } from '@state/saveStore';
import { useUiStore } from '@state/uiStore';
import { resetSaveStore } from '../helpers/saveStore';
import { renderRoute } from '../utils';

vi.mock('@game/PhaserGame', async () => import('../helpers/fakeSceneHost'));

const FRUITS = catalog.fruits;
const NAME_KEYS = FRUITS.map((f) => f.assets.nameVoice);
const PROMPT_KEYS = FRUITS.map((f) => `fr_${f.id}_nA`);
const ALL = [...NAME_KEYS, ...PROMPT_KEYS];

beforeEach(() => {
  useUiStore.setState({ settingsOpen: false, activeScene: null, preload: 'idle' });
  resetSaveStore();
});
afterEach(() => {
  vi.restoreAllMocks();
});

const activity = () => screen.getByTestId('activity');

describe('FruitsExplore: UI → EventBus → controlador → AudioManager', () => {
  it('muestra las 12 frutas, cada una con su botón accesible', async () => {
    renderRoute('/play/fruits-explore', ALL);
    for (const f of FRUITS)
      expect(await screen.findByRole('button', { name: `Escuchar ${f.name}` })).toBeInTheDocument();
    expect(FRUITS).toHaveLength(12);
  });

  it.each(FRUITS.map((f) => [f.id, f.name]))(
    'tocar %s reproduce SU nombre grabado (fr_<id>_name)',
    async (id, name) => {
      const user = userEvent.setup();
      const { backend, net } = renderRoute('/play/fruits-explore', ALL);
      await user.click(await screen.findByRole('button', { name: `Escuchar ${name}` }));
      await waitFor(() => {
        expect(backend.started).toHaveLength(1);
      });
      expect(backend.labelOf(0)).toBe(`fr_${id}_name`);
      expect(net.calls).toContain(`/assets/audio/fruits/${id}-name.mp3`);
      expect(activity()).toHaveAttribute('data-last-tap', id);
      expect(activity()).toHaveAttribute('data-last-audio', 'played');
    },
  );

  it('NUNCA pide ni reproduce onomatopeyas para las frutas', async () => {
    const user = userEvent.setup();
    const { backend, net } = renderRoute('/play/fruits-explore', ALL);
    for (const f of FRUITS.slice(0, 4)) {
      await user.click(await screen.findByRole('button', { name: `Escuchar ${f.name}` }));
    }
    await waitFor(() => {
      expect(backend.started.length).toBeGreaterThan(0);
    });
    const labels = backend.started.map((_, i) => backend.labelOf(i) ?? '');
    expect(labels.every((l) => l.startsWith('fr_') && !l.includes('onoma'))).toBe(true);
    expect(net.calls.some((c) => c.includes('onoma'))).toBe(false);
  });

  it('si falta la grabación no suena nada y se declara «missing»', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', []);
    await user.click(await screen.findByRole('button', { name: 'Escuchar Mango' }));
    await waitFor(() => {
      expect(activity()).toHaveAttribute('data-last-audio', 'missing');
    });
    expect(backend.started).toHaveLength(0);
  });

  it('respeta «Narración» de Configuración y el volumen se aplica al bus maestro', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', ALL);
    const mango = await screen.findByRole('button', { name: 'Escuchar Mango' });
    act(() => {
      useSaveStore.getState().updateSettings({ narration: false });
    });
    await user.click(mango);
    expect(backend.started).toHaveLength(0);

    act(() => {
      useSaveStore.getState().updateSettings({ narration: true, masterVolume: 0.3 });
    });
    await user.click(mango);
    await waitFor(() => {
      expect(backend.started).toHaveLength(1);
    });
    expect(backend.buses[0]?.volume).toBeCloseTo(0.3);
  });

  it('un sonido nuevo cancela el anterior', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', ALL);
    await user.click(await screen.findByRole('button', { name: 'Escuchar Manzana' }));
    await waitFor(() => {
      expect(backend.started).toHaveLength(1);
    });
    await user.click(screen.getByRole('button', { name: 'Escuchar Aguacate' }));
    await waitFor(() => {
      expect(backend.started).toHaveLength(2);
    });
    expect(backend.started[0]?.stopped).toBe(true);
    expect(backend.live).toHaveLength(1);
  });

  it('al salir de la pantalla se corta la voz', async () => {
    const user = userEvent.setup();
    const { backend, router } = renderRoute('/play/fruits-explore', ALL);
    await user.click(await screen.findByRole('button', { name: 'Escuchar Pera' }));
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

/** Hace que cada sonido «termine solo», como ocurriría con un MP3 real. */
function autoEnd(backend: { started: { end: () => void }[] }): () => void {
  const timer = setInterval(() => {
    for (const v of backend.started) v.end();
  }, 15);
  return () => {
    clearInterval(timer);
  };
}

describe('FruitsGuess: pregunta grabada, 3 alternativas, validación y 5 preguntas', () => {
  const options = () => screen.getAllByRole('button', { name: /^Opción \d de 3$/ });
  const promptId = (backend: {
    started: unknown[];
    labelOf: (i: number) => string | undefined;
  }) => {
    const keys = backend.started.map((_, i) => backend.labelOf(i) ?? '');
    return keys
      .filter((k) => k.endsWith('_nA'))
      .at(-1)
      ?.replace(/^fr_|_nA$/g, '');
  };

  it('reproduce «Encuentra el …» (fr_<id>_nA) y muestra 3 opciones sin nombre más el botón de repetir', async () => {
    const { backend } = renderRoute('/play/fruits-guess', ALL);
    await waitFor(() => {
      expect(backend.started).toHaveLength(1);
    });
    expect(backend.labelOf(0)).toMatch(/^fr_[a-z]+_nA$/);
    expect(options()).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Escuchar de nuevo el sonido' })).toBeInTheDocument();
    for (const f of FRUITS) expect(within(activity()).queryByText(f.name)).toBeNull();
  });

  it('repetir la pista vuelve a reproducir la misma grabación, sin límite', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-guess', ALL);
    await waitFor(() => {
      expect(backend.started).toHaveLength(1);
    });
    const first = backend.labelOf(0);
    for (let i = 0; i < 3; i++) {
      await user.click(screen.getByRole('button', { name: 'Escuchar de nuevo el sonido' }));
      await waitFor(() => {
        expect(backend.started).toHaveLength(i + 2);
      });
      expect(backend.labelOf(i + 1)).toBe(first);
    }
  });

  it('un fallo se registra sin avanzar; acertar reproduce el nombre y pasa a la pregunta 2', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-guess', ALL);
    const stop = autoEnd(backend);
    await waitFor(() => {
      expect(backend.started).toHaveLength(1);
    });
    const target = promptId(backend)!;
    const buttons = options();
    const ids = buttons.map((b) => b.getAttribute('data-target') ?? '');
    expect(ids).toContain(target);
    const wrongBtn = buttons[ids.findIndex((id) => id !== target)]!;

    await user.click(wrongBtn);
    await waitFor(() => {
      expect(activity()).toHaveAttribute('data-wrong', '1');
    });
    expect(activity()).toHaveAttribute('data-question', '1');

    await user.click(buttons[ids.indexOf(target)]!);
    await waitFor(() => {
      expect(activity()).toHaveAttribute('data-solved', '1');
    });
    await waitFor(() => {
      expect(activity()).toHaveAttribute('data-question', '2');
    });
    const labels = backend.started.map((_, i) => backend.labelOf(i));
    expect(labels).toContain(`fr_${target}_name`);
    stop();
  });

  it('partida completa de 5 preguntas: objetivos distintos, final positivo y «Jugar otra vez»', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-guess', ALL);
    const stop = autoEnd(backend);
    const targets: string[] = [];
    for (let q = 1; q <= 5; q++) {
      await waitFor(() => {
        expect(activity()).toHaveAttribute('data-question', String(q));
      });
      await waitFor(() => {
        expect(promptId(backend)).toBeDefined();
      });
      const target = promptId(backend)!;
      targets.push(target);
      const btn = options().find((b) => b.getAttribute('data-target') === target)!;
      await user.click(btn);
      await waitFor(() => {
        expect(activity()).toHaveAttribute('data-solved', String(q));
      });
    }
    expect(new Set(targets).size).toBe(5);
    expect(await screen.findByTestId('guess-complete')).toBeInTheDocument();
    expect(screen.getByText('¡Lo lograste!')).toBeInTheDocument();
    expect(activity()).toHaveAttribute('data-wrong', '0');
    expect(useUiStore.getState().lastGuessSummary).toMatchObject({
      total: 5,
      solved: 5,
      firstTryCorrect: 5,
      wrongAttempts: 0,
      completed: true,
    });

    stop();
    await user.click(screen.getByRole('button', { name: 'Jugar otra vez' }));
    await waitFor(() => {
      expect(screen.queryByTestId('guess-complete')).toBeNull();
    });
    expect(activity()).toHaveAttribute('data-question', '1');
  });

  it('sin las grabaciones el juego sigue siendo jugable y no suena nada', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-guess', []);
    await waitFor(() => {
      expect(options()).toHaveLength(3);
    });
    await user.click(options()[0]!);
    await waitFor(() => {
      expect(activity()).toHaveAttribute('data-answers', '1');
    });
    expect(backend.started).toHaveLength(0);
  });
});

describe('Animales con los mismos motores (sin duplicar lógica)', () => {
  it('la misma cadena reproduce la onomatopeya del animal en explora y en adivina', async () => {
    const user = userEvent.setup();
    const explore = renderRoute('/play/animals-explore', ['an_cow_onoma']);
    await user.click(await screen.findByRole('button', { name: 'Escuchar Vaca' }));
    await waitFor(() => {
      expect(explore.backend.labelOf(0)).toBe('an_cow_onoma');
    });
    explore.unmount();

    const keys = catalog.animals.map((a) => a.assets.sound);
    const guess = renderRoute('/play/animals-guess', keys);
    await waitFor(() => {
      expect(guess.backend.labelOf(0)).toMatch(/^an_[a-z]+_onoma$/);
    });
  });
});
