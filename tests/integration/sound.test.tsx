import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initialSettings, useSettingsStore } from '@state/settingsStore';
import { useUiStore } from '@state/uiStore';
import { renderRoute } from '../utils';

vi.mock('@game/PhaserGame', () => ({ PhaserGame: () => <div data-testid="game-host" /> }));

const FRUITS = ['apple', 'banana', 'mango', 'pineapple', 'watermelon', 'orange'] as const;
const NAMES: Record<(typeof FRUITS)[number], string> = {
  apple: 'Manzana',
  banana: 'Plátano',
  mango: 'Mango',
  pineapple: 'Piña',
  watermelon: 'Sandía',
  orange: 'Naranja',
};
const ALL_KEYS = FRUITS.map((f) => `fr_${f}_name`);

beforeEach(() => {
  useUiStore.setState({ settingsOpen: false, activeScene: null, preload: 'idle' });
  useSettingsStore.setState({ ...initialSettings });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('botón de sonido ⇢ grabación real (integración UI + AudioManager)', () => {
  it.each(FRUITS)('«Escuchar %s» reproduce el archivo de SU nombre grabado', async (id) => {
    const user = userEvent.setup();
    const { backend, net } = renderRoute('/play/fruits-explore', ALL_KEYS);
    const button = screen.getByRole('button', { name: `Escuchar ${NAMES[id]}` });

    await user.click(button);
    await waitFor(() => {
      expect(button).toHaveAttribute('data-playing', 'true');
    });
    expect(backend.started).toHaveLength(1);
    expect(backend.labelOf(0)).toBe(`fr_${id}_name`);
    expect(net.calls).toContain(`/assets/audio/fruits/fr_${id}_name.mp3`);
  });

  it('el botón indica «sonando» solo mientras suena de verdad y vuelve a reposo al terminar', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', ALL_KEYS);
    const button = screen.getByRole('button', { name: 'Escuchar Manzana' });
    expect(button).toHaveAttribute('data-playing', 'false');

    await user.click(button);
    await waitFor(() => {
      expect(button).toHaveAttribute('data-playing', 'true');
    });
    act(() => {
      backend.started[0]?.end();
    });
    await waitFor(() => {
      expect(button).toHaveAttribute('data-playing', 'false');
    });
  });

  it('tocar la tarjeta del animal también reproduce su sonido', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', ALL_KEYS);
    await user.click(screen.getByRole('button', { name: 'Mango' }));
    await waitFor(() => {
      expect(backend.labelOf(0)).toBe('fr_mango_name');
    });
  });

  it('un sonido nuevo cancela el anterior: solo uno suena y solo un botón está activo', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', ALL_KEYS);
    const cow = screen.getByRole('button', { name: 'Escuchar Manzana' });
    const dog = screen.getByRole('button', { name: 'Escuchar Plátano' });

    await user.click(cow);
    await waitFor(() => {
      expect(cow).toHaveAttribute('data-playing', 'true');
    });
    await user.click(dog);
    await waitFor(() => {
      expect(dog).toHaveAttribute('data-playing', 'true');
    });
    await waitFor(() => {
      expect(cow).toHaveAttribute('data-playing', 'false');
    });
    expect(backend.started[0]?.stopped).toBe(true);
    expect(backend.live).toHaveLength(1);
    expect(backend.labelOf(1)).toBe('fr_banana_name');
  });

  it('el audio se desbloquea con el primer toque, no al montar la pantalla', async () => {
    const user = userEvent.setup();
    const { backend, audio } = renderRoute('/play/fruits-explore', ALL_KEYS);
    await waitFor(() => {
      expect(audio.isLoaded('fr_apple_name')).toBe(true); // precargado al montar
    });
    expect(backend.unlockCalls).toBe(0);
    expect(audio.state).toBe('locked');
    await user.click(screen.getByRole('button', { name: 'Escuchar Manzana' }));
    await waitFor(() => {
      expect(audio.state).toBe('unlocked');
    });
    expect(backend.unlockCalls).toBe(1);
  });

  it('precarga los 6 nombres grabados de la pantalla antes de cualquier toque', async () => {
    const { net } = renderRoute('/play/fruits-explore', ALL_KEYS);
    await waitFor(() => {
      for (const a of FRUITS) expect(net.calls).toContain(`/assets/audio/fruits/fr_${a}_name.mp3`);
    });
  });

  it('si falta la grabación NO suena nada y se declara el recurso faltante en pantalla', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', []);
    const button = screen.getByRole('button', { name: 'Escuchar Manzana' });
    await user.click(button);
    await waitFor(() => {
      expect(button).toHaveAttribute('data-audio', 'missing');
    });
    expect(button).toHaveAttribute('data-playing', 'false');
    expect(backend.started).toHaveLength(0);
    expect(screen.getAllByText('Audio faltante')).toHaveLength(1);
  });

  it('nunca recurre a la voz del navegador ni a tonos sintéticos', async () => {
    const speak = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn() });
    const user = userEvent.setup();
    renderRoute('/play/fruits-explore', []);
    await user.click(screen.getByRole('button', { name: 'Escuchar Manzana' }));
    await user.click(screen.getByRole('button', { name: 'Plátano' }));
    expect(speak).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('respeta «Narración» de Configuración', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', ALL_KEYS);
    act(() => {
      useSettingsStore.getState().setNarration(false);
    });
    await user.click(screen.getByRole('button', { name: 'Escuchar Manzana' }));
    expect(backend.started).toHaveLength(0);

    act(() => {
      useSettingsStore.getState().setNarration(true);
    });
    await user.click(screen.getByRole('button', { name: 'Escuchar Manzana' }));
    await waitFor(() => {
      expect(backend.started).toHaveLength(1);
    });
  });

  it('el volumen de Configuración se aplica al bus maestro', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', ALL_KEYS);
    act(() => {
      useSettingsStore.getState().setVolume(0.3);
    });
    await user.click(screen.getByRole('button', { name: 'Escuchar Manzana' }));
    await waitFor(() => {
      expect(backend.buses[0]?.volume).toBeCloseTo(0.3);
    });
  });

  it('al salir de la pantalla se corta la voz que estaba sonando', async () => {
    const user = userEvent.setup();
    const { backend, router } = renderRoute('/play/fruits-explore', ALL_KEYS);
    await user.click(screen.getByRole('button', { name: 'Escuchar Manzana' }));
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

describe('frutas', () => {
  it('fruits-explore reproduce el nombre grabado de la fruta (mango)', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-explore', ['fr_mango_name', 'fr_apple_name']);
    await user.click(screen.getByRole('button', { name: 'Escuchar Mango' }));
    await waitFor(() => {
      expect(backend.labelOf(0)).toBe('fr_mango_name');
    });
  });

  it('fruits-guess: «Escuchar pista» reproduce la narración grabada', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-guess', ['fr_apple_nA']);
    await user.click(screen.getByRole('button', { name: 'Escuchar pista' }));
    await waitFor(() => {
      expect(backend.labelOf(0)).toBe('fr_apple_nA');
    });
  });

  it('fruits-guess sin la narración: se declara como faltante', async () => {
    const user = userEvent.setup();
    const { backend } = renderRoute('/play/fruits-guess', []);
    const button = screen.getByRole('button', { name: 'Escuchar pista' });
    await user.click(button);
    await waitFor(() => {
      expect(button).toHaveAttribute('data-audio', 'missing');
    });
    expect(backend.started).toHaveLength(0);
  });
});
