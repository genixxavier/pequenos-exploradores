import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialSettings, useSettingsStore } from '@state/settingsStore';
import { useUiStore } from '@state/uiStore';
import { renderRoute } from '../utils';

// La ruta técnica monta el motor real; en jsdom se sustituye por un stub.
vi.mock('@game/PhaserGame', () => ({ PhaserGame: () => <div data-testid="game-host" /> }));

beforeEach(() => {
  useUiStore.setState({ settingsOpen: false, activeScene: null });
  useSettingsStore.setState({ ...initialSettings });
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
  '/play/memory',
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
      '/play/memory',
    ]);
    for (const n of nodes) {
      expect(n).not.toHaveAttribute('aria-disabled');
    }
  });

  it('anuncia las estrellas de ejemplo y avisa de que son datos de muestra', () => {
    renderRoute('/worlds/animals');
    expect(screen.getByRole('link', { name: /Explora.*3 de 3 estrellas/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Adivina.*2 de 3 estrellas/ })).toBeInTheDocument();
    expect(screen.getByText(/Estrellas de ejemplo/)).toBeInTheDocument();
  });

  it('un mundo desconocido lleva a la salida segura', () => {
    renderRoute('/worlds/otro');
    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/');
  });
});

describe('GameScreen (maqueta, sin lógica)', () => {
  it.each(['animals-explore', 'animals-guess'])(
    '%s: hospeda la escena de Phaser y ya no es una maqueta',
    (activity) => {
      renderRoute(`/play/${activity}`);
      expect(screen.getByTestId('activity')).toBeInTheDocument();
      expect(screen.getByTestId('game-host')).toBeInTheDocument();
      expect(screen.queryByTestId('placeholder-banner')).toBeNull();
      expect(screen.getByRole('link', { name: 'Volver' })).toHaveAttribute(
        'href',
        '/worlds/animals',
      );
    },
  );

  it('animals-guess: el título no revela ningún animal', () => {
    renderRoute('/play/animals-guess');
    expect(
      screen.getByRole('heading', { level: 1, name: '¿Quién hace ese sonido?' }),
    ).toBeInTheDocument();
  });

  it('fruits-guess: «Escuchar pista» visible y 3 frutas sin nombre', () => {
    renderRoute('/play/fruits-guess');
    expect(screen.getByRole('button', { name: 'Escuchar pista' })).toHaveTextContent(
      'Escuchar pista',
    );
    expect(screen.getAllByRole('button', { name: /^Opción \d de 3$/ })).toHaveLength(3);
    expect(screen.queryByText('Manzana')).toBeNull();
  });

  it('fruits-explore: nombres de frutas con sonido', () => {
    renderRoute('/play/fruits-explore');
    expect(screen.getByRole('button', { name: 'Mango' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escuchar Piña' })).toBeInTheDocument();
  });

  it('memory: 8 cartas, 2 boca arriba y 6 boca abajo', () => {
    renderRoute('/play/memory');
    expect(screen.getByText('Parejas encontradas: 1 de 4')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /boca abajo/ })).toHaveLength(6);
    expect(screen.getAllByRole('button', { name: /boca arriba/ })).toHaveLength(2);
  });

  it.each(['fruits-explore', 'fruits-guess', 'memory'])(
    '%s: está identificada como maqueta y enlaza a resultados',
    (activity) => {
      renderRoute(`/play/${activity}`);
      const banner = screen.getByTestId('placeholder-banner');
      expect(banner).toHaveTextContent('MAQUETA');
      expect(within(banner).getByRole('link', { name: 'Ver resultados' })).toHaveAttribute(
        'href',
        '/results',
      );
    },
  );

  it('una actividad desconocida lleva a la salida segura', () => {
    renderRoute('/play/otra');
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument();
  });
});

describe('ResultsScreen y RewardsScreen', () => {
  it('resultados: mensaje, 3 estrellas y dos acciones', () => {
    renderRoute('/results');
    expect(screen.getByRole('heading', { level: 1, name: '¡Lo lograste!' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '3 de 3 estrellas' })).toBeInTheDocument();
    expect(screen.getByText('¡Eres un gran explorador!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a jugar' })).toHaveAttribute('href', '/worlds');
    expect(screen.getByRole('link', { name: 'Ir al inicio' })).toHaveAttribute('href', '/');
  });

  it('recompensas: ganadas y por descubrir; avisa que es diseño provisional', () => {
    renderRoute('/rewards');
    const list = screen.getByRole('list', { name: 'Recompensas' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(8);
    expect(within(list).getAllByLabelText(/Recompensa ganada/)).toHaveLength(4);
    expect(within(list).getAllByLabelText('Recompensa por descubrir')).toHaveLength(4);
    expect(screen.getByText(/sin maqueta aprobada/)).toBeInTheDocument();
  });
});

describe('SettingsModal', () => {
  it('replica la vista 10: 3 interruptores, volumen, reiniciar (deshabilitado) y cerrar', async () => {
    const user = userEvent.setup();
    renderRoute('/');
    await user.click(screen.getByRole('button', { name: 'Configuración' }));
    const dialog = screen.getByRole('dialog', { name: 'Configuración' });

    expect(within(dialog).getByRole('switch', { name: 'Sonidos de animales' })).toBeChecked();
    expect(within(dialog).getByRole('switch', { name: 'Narraciones' })).toBeChecked();
    expect(within(dialog).getByRole('switch', { name: 'Música ambiental' })).not.toBeChecked();
    expect(within(dialog).getByLabelText('Volumen')).toHaveAttribute('aria-valuetext', '60 %');
    expect(within(dialog).getByRole('button', { name: 'Reiniciar progreso' })).toBeDisabled();

    await user.click(within(dialog).getByRole('switch', { name: 'Música ambiental' }));
    expect(useSettingsStore.getState().music).toBe(true);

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
