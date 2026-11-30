import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSaveStore } from '@state/saveStore';
import { useUiStore } from '@state/uiStore';
import { resetSaveStore } from '../helpers/saveStore';
import { DAY, engine, fresh, guessSummary, memorySummary } from '../helpers/saves';
import { renderRoute, renderRouteUnlocked } from '../utils';

vi.mock('@game/PhaserGame', async () => import('../helpers/fakeSceneHost'));

const VOICE = ['in_welcome', 'in_select-world', 'in_next-level', 'fb_excellent', 'fb_great-job'];

beforeEach(() => {
  useUiStore.setState({ settingsOpen: false, activeScene: null, preload: 'idle' });
  resetSaveStore();
});

describe('instrucciones grabadas en las pantallas', () => {
  it('«¿Qué quieres explorar?» la dice al entrar, pero solo si ya hubo un gesto', async () => {
    const locked = renderRoute('/worlds', VOICE);
    await new Promise((r) => setTimeout(r, 30));
    expect(locked.backend.started).toHaveLength(0);
    expect(locked.backend.unlockCalls).toBe(0); // no se fuerza el AudioContext
    locked.unmount();

    const { backend } = await renderRouteUnlocked('/worlds', VOICE);
    await waitFor(() => {
      expect(backend.labelOf(0)).toBe('in_select-world');
    });
  });

  it('bienvenida: el botón de sonido reproduce la grabación y la marca como sonando', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/', VOICE);
    const button = screen.getByRole('button', { name: 'Escuchar la bienvenida' });
    await user.click(button);
    await waitFor(() => {
      expect(backend.labelOf(0)).toBe('in_welcome');
    });
    expect(button).toHaveAttribute('data-playing', 'true');
  });

  it('bienvenida: con el audio ya desbloqueado saluda sola al volver al inicio', async () => {
    const { backend } = await renderRouteUnlocked('/', VOICE);
    await waitFor(() => {
      expect(backend.labelOf(0)).toBe('in_welcome');
    });
  });

  it('si falta la grabación, el botón de bienvenida declara «Audio faltante»', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/', []);
    await user.click(screen.getByRole('button', { name: 'Escuchar la bienvenida' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Escuchar la bienvenida' })).toHaveAttribute(
        'data-audio',
        'missing',
      );
    });
    expect(backend.started).toHaveLength(0);
  });
});

describe('Resultados: siguiente nivel', () => {
  const show = (out: NonNullable<ReturnType<typeof engine.recordGuess>>) => {
    useSaveStore.setState({ save: out.save, lastResult: out.result });
  };

  it.each([
    ['animals-guess', '/play/animals-memory'],
    ['fruits-guess', '/play/fruits-memory'],
  ])('tras %s lleva a %s', (activity, next) => {
    show(engine.recordGuess(fresh(), activity as 'animals-guess', guessSummary(3), DAY)!);
    renderRoute('/results', VOICE);
    expect(screen.getByRole('link', { name: 'Siguiente nivel' })).toHaveAttribute('href', next);
  });

  it('tras la memoria vuelve al mapa de mundos', () => {
    show(engine.recordMemory(fresh(), 'fruits-memory', memorySummary(0), DAY)!);
    renderRoute('/results', VOICE);
    expect(screen.getByRole('link', { name: 'Siguiente nivel' })).toHaveAttribute(
      'href',
      '/worlds',
    );
  });

  it('al terminar la felicitación suena la invitación al siguiente nivel', async () => {
    show(engine.recordGuess(fresh(), 'animals-guess', guessSummary(5), DAY)!);
    const { backend } = await renderRouteUnlocked('/results', [...VOICE, 'fb_congratulations']);
    const seq = ['fb_excellent', 'fb_congratulations', 'in_next-level'];
    for (const [i, key] of seq.entries()) {
      await waitFor(() => {
        expect(backend.started).toHaveLength(i + 1);
      });
      expect(backend.labelOf(i)).toBe(key);
      backend.started[i]?.end();
    }
  });
});
