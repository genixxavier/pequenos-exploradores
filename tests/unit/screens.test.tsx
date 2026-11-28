import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSaveStore } from '@state/saveStore';
import { useUiStore } from '@state/uiStore';
import { resetSaveStore } from '../helpers/saveStore';
import { renderRoute } from '../utils';

// La ruta técnica monta el motor real; en jsdom se sustituye por un stub.
vi.mock('@game/PhaserGame', () => ({ PhaserGame: () => <div data-testid="game-host" /> }));

beforeEach(() => {
  useUiStore.setState({ settingsOpen: false, activeScene: null });
  resetSaveStore();
});

const SCREENS = [
  '/',
  '/worlds',
  '/worlds/animals',
  '/worlds/fruits',
  '/play/animals-explore',
  '/play/animals-guess',
  '/play/fruits-explore',
  '/play/fruits-guess',
  '/play/animals-memory',
  '/play/fruits-memory',
  '/results',
  '/rewards',
];

describe('todas las pantallas', () => {
  it.each(SCREENS)('%s: un único h1, un escenario lógico y un <main>', (path) => {
    const { container } = renderRoute(path);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByTestId('stage')).toHaveLength(1);
    expect(container.querySelectorAll('main')).toHaveLength(1);
  });

  it.each(SCREENS)('%s: todos los botones y enlaces tienen nombre accesible', (path) => {
    renderRoute(path);
    for (const el of [...screen.queryAllByRole('button'), ...screen.queryAllByRole('link')]) {
      expect(el, el.outerHTML.slice(0, 120)).toHaveAccessibleName();
    }
  });

  it.each(SCREENS)('%s: ninguna imagen provisional es anunciada a lectores de pantalla', (path) => {
    const { container } = renderRoute(path);
    for (const art of container.querySelectorAll('[data-placeholder="true"]')) {
      if (art.tagName === 'SPAN' && art.textContent.includes('Provisional')) {
        expect(art).toHaveAttribute('aria-hidden', 'true');
      }
    }
  });
});

describe('WelcomeScreen', () => {
  it('muestra título, JUGAR hacia /worlds y los placeholders identificados', () => {
    const { container } = renderRoute('/');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Pequeños\s*Exploradores/,
    );
    expect(screen.getByRole('link', { name: 'JUGAR' })).toHaveAttribute('href', '/worlds');
    expect(container.querySelectorAll('[data-placeholder="true"]').length).toBeGreaterThanOrEqual(
      4,
    );
  });

  it('el engranaje abre la configuración', async () => {
    const user = userEvent.setup();
    renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
    expect(screen.getByRole('dialog', { name: 'Configuración' })).toBeInTheDocument();
  });
});

describe('WorldSelectionScreen', () => {
  it('ofrece los dos mundos, recompensas y volver', () => {
    renderRoute('/worlds');
    expect(screen.getByRole('link', { name: 'Los animales' })).toHaveAttribute(
      'href',
      '/worlds/animals',
    );
    expect(screen.getByRole('link', { name: 'Las frutas' })).toHaveAttribute(
      'href',
      '/worlds/fruits',
    );
    expect(screen.getByRole('link', { name: /Mis recompensas/ })).toHaveAttribute(
      'href',
      '/rewards',
    );
    expect(screen.getByRole('link', { name: 'Volver' })).toHaveAttribute('href', '/');
  });
});

describe('LevelSelectionScreen', () => {
  it.each([
    ['animals', 'El mundo de los animales', 'animals'],
    ['fruits', 'El mundo de las frutas', 'fruits'],
  ])('%s: tres actividades, todas accesibles (sin bloqueos)', (world, title, prefix) => {
    renderRoute(`/worlds/${world}`);
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    const nodes = [/Nivel 1: Explora/, /Nivel 2: Adivina/, /Nivel 3: Memoria/].map((n) =>
      screen.getByRole('link', { name: n }),
    );
    expect(nodes.map((n) => n.getAttribute('href'))).toEqual([
      `/play/${prefix}-explore`,
      `/play/${prefix}-guess`,
      `/play/${prefix}-memory`,
    ]);
    for (const n of nodes) {
      expect(n).not.toHaveAttribute('aria-disabled');
    }
  });

  it('sin progreso muestra 0 estrellas y ya no hay datos de ejemplo', () => {
    renderRoute('/worlds/animals');
    expect(screen.getByRole('link', { name: /Explora.*0 de 3 estrellas/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Adivina.*0 de 3 estrellas/ })).toBeInTheDocument();
    expect(screen.queryByText(/Estrellas de ejemplo/)).toBeNull();
  });

  it('las estrellas salen del guardado, por mundo', () => {
    const s = useSaveStore.getState();
    const save = s.save;
    useSaveStore.setState({
      save: {
        ...save,
        progress: {
          ...save.progress,
          levels: {
            ...save.progress.levels,
            'animals-guess': { stars: 3, bestScore: 5, plays: 1, completions: 1 },
            'fruits-explore': { stars: 2, bestScore: 8, plays: 1, completions: 0 },
          },
        },
      },
    });
    const { unmount } = renderRoute('/worlds/animals');
    expect(screen.getByRole('link', { name: /Adivina.*3 de 3 estrellas/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explora.*0 de 3 estrellas/ })).toBeInTheDocument();
    unmount();
    renderRoute('/worlds/fruits');
    expect(screen.getByRole('link', { name: /Explora.*2 de 3 estrellas/ })).toBeInTheDocument();
  });

  it('un mundo desconocido lleva a la salida segura', () => {
    renderRoute('/worlds/otro');
    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/');
  });
});

describe('GameScreen (maqueta, sin lógica)', () => {
  it.each([
    'animals-explore',
    'animals-guess',
    'animals-memory',
    'fruits-explore',
    'fruits-guess',
    'fruits-memory',
  ])('%s: hospeda la escena de Phaser y ya no es una maqueta', (activity) => {
    renderRoute(`/play/${activity}`);
    expect(screen.getByTestId('activity')).toBeInTheDocument();
    expect(screen.getByTestId('game-host')).toBeInTheDocument();
    expect(screen.queryByTestId('placeholder-banner')).toBeNull();
    expect(screen.getByRole('link', { name: 'Volver' })).toHaveAttribute(
      'href',
      `/worlds/${activity.split('-')[0]}`,
    );
  });

  it('animals-guess: el título no revela ningún animal', () => {
    renderRoute('/play/animals-guess');
    expect(
      screen.getByRole('heading', { level: 1, name: '¿Quién hace ese sonido?' }),
    ).toBeInTheDocument();
  });

  it.each(['animals', 'fruits'])('%s-memory: título y vuelta al mundo, sin maqueta', (world) => {
    renderRoute(`/play/${world}-memory`);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Encuentra las parejas' }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('placeholder-banner')).toBeNull();
  });

  it('la actividad antigua «memory» ya no existe', () => {
    renderRoute('/play/memory');
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument();
  });

  it('una actividad desconocida lleva a la salida segura', () => {
    renderRoute('/play/otra');
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument();
  });
});

describe('ResultsScreen y RewardsScreen (sin partidas)', () => {
  it('resultados sin partida: invita a jugar en lugar de enseñar datos inventados', () => {
    renderRoute('/results');
    expect(screen.getByTestId('results-empty')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /estrellas/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Jugar' })).toHaveAttribute('href', '/worlds');
  });

  it('recompensas sin progreso: seis medallas por ganar y 0 estrellas', () => {
    renderRoute('/rewards');
    const list = screen.getByRole('list', { name: 'Medallas' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(within(list).getAllByLabelText('Medalla por ganar')).toHaveLength(6);
    expect(screen.getByLabelText('0 de 18 estrellas')).toBeInTheDocument();
    expect(screen.getByText(/sin maqueta aprobada/)).toBeInTheDocument();
  });
});

describe('SettingsModal', () => {
  it('replica la vista 10: 3 interruptores, volumen, reiniciar y cerrar', async () => {
    const user = userEvent.setup();
    renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
    const dialog = screen.getByRole('dialog', { name: 'Configuración' });

    expect(within(dialog).getByRole('switch', { name: 'Sonidos de animales' })).toBeChecked();
    expect(within(dialog).getByRole('switch', { name: 'Narraciones' })).toBeChecked();
    expect(within(dialog).getByRole('switch', { name: 'Música ambiental' })).not.toBeChecked();
    expect(within(dialog).getByLabelText('Volumen')).toHaveAttribute('aria-valuetext', '60 %');
    expect(within(dialog).getByRole('button', { name: 'Reiniciar progreso' })).toBeEnabled();

    await user.click(within(dialog).getByRole('switch', { name: 'Música ambiental' }));
    expect(useSaveStore.getState().save.settings.music).toBe(true);

    await user.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Configuración' })).toHaveFocus();
  });

  it('Esc cierra el modal', async () => {
    const user = userEvent.setup();
    renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('ruta técnica', () => {
  it('/dev/engine monta un único contenedor de juego', () => {
    renderRoute('/dev/engine');
    expect(screen.getAllByTestId('game-host')).toHaveLength(1);
  });
});
