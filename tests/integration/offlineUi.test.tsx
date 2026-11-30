import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OfflineManager, OfflineState } from '@infra/pwa';
import { pwaActions, useOfflineStore } from '@state/offlineStore';
import { useUiStore } from '@state/uiStore';
import { resetSaveStore } from '../helpers/saveStore';
import { renderRoute } from '../utils';

const base: OfflineState = {
  phase: 'checking',
  unsupportedReason: null,
  appReady: true,
  online: true,
  version: 'v1',
  progress: { done: 0, total: 10, bytesDone: 0, bytesTotal: 5 * 1024 * 1024 },
  failed: [],
  error: null,
};

const fakeManager = () => {
  const m = {
    start: vi.fn().mockResolvedValue(undefined),
    cancel: vi.fn(),
    retry: vi.fn().mockResolvedValue(undefined),
  };
  pwaActions.manager = m as unknown as OfflineManager;
  return m;
};

const show = (patch: Partial<OfflineState>, update = false) => {
  act(() => {
    useOfflineStore.setState({ offline: { ...base, ...patch }, updateAvailable: update });
  });
};

const openSettings = async () => {
  const user = userEvent.setup();
  renderRoute('/');
  await user.click(screen.getByRole('button', { name: 'Configuración' }));
  return { user, panel: screen.getByTestId('offline-status') };
};

beforeEach(() => {
  resetSaveStore();
  useUiStore.setState({ settingsOpen: false, activeScene: null });
  useOfflineStore.setState({ offline: { ...base }, updateAvailable: false });
  pwaActions.applyUpdate = () => undefined;
});

describe('Configuración → «Jugar sin conexión»', () => {
  it('sin soporte explica el motivo (HTTPS) y no ofrece descargar', async () => {
    show({ phase: 'unsupported', unsupportedReason: 'insecure-context' });
    const { panel } = await openSettings();
    expect(within(panel).getByTestId('offline-unsupported')).toHaveTextContent(/HTTPS/);
    expect(within(panel).queryByRole('button')).toBeNull();
  });

  it('faltan archivos: ofrece descargar (con el tamaño) y lo pide al gestor', async () => {
    const m = fakeManager();
    show({ phase: 'idle' });
    const { user, panel } = await openSettings();
    expect(panel).toHaveTextContent('5.0 MB');
    await user.click(
      within(panel).getByRole('button', { name: 'Descargar para jugar sin conexión' }),
    );
    expect(m.start).toHaveBeenCalledOnce();
  });

  it('sin conexión y con faltantes: no ofrece descargar', async () => {
    show({ phase: 'idle', online: false });
    const { panel } = await openSettings();
    expect(panel).toHaveTextContent(/Conéctate/);
    expect(within(panel).queryByRole('button')).toBeNull();
  });

  it('descargando: indicador con porcentaje, barra de progreso y botón Cancelar; NO dice «listo»', async () => {
    const m = fakeManager();
    show({ phase: 'downloading', progress: { ...base.progress, done: 4 } });
    const { user, panel } = await openSettings();
    expect(within(panel).getByTestId('offline-progress')).toHaveTextContent('40 % (4 de 10)');
    expect(within(panel).getByRole('progressbar', { name: 'Descarga' })).toHaveAttribute(
      'aria-valuenow',
      '4',
    );
    expect(within(panel).queryByTestId('offline-ready')).toBeNull();
    await user.click(within(panel).getByRole('button', { name: 'Cancelar' }));
    expect(m.cancel).toHaveBeenCalledOnce();
  });

  it('«Listo para jugar sin conexión» solo en la fase «ready»', async () => {
    show({ phase: 'ready', progress: { ...base.progress, done: 10 } });
    const { panel } = await openSettings();
    expect(within(panel).getByTestId('offline-ready')).toHaveTextContent(
      /Listo para jugar sin conexión.*10 archivos/,
    );
  });

  it.each([
    ['network', /conexión/],
    ['storage-full', /espacio/],
    ['storage-error', /no pudo guardar/],
    ['not-audio', /no es válido/],
    ['manifest', /lista de archivos/],
  ] as const)('error «%s»: mensaje claro y nunca «listo»', async (error, text) => {
    show({ phase: 'error', error, failed: [{ url: 'x.mp3', reason: 'network' }] });
    const { panel } = await openSettings();
    expect(within(panel).getByTestId('offline-error')).toHaveTextContent(text);
    expect(within(panel).getByTestId('offline-error')).toHaveTextContent('1 sin guardar');
    expect(within(panel).queryByTestId('offline-ready')).toBeNull();
  });

  it('un error de red ofrece Reintentar; sin espacio no (reintentar no serviría)', async () => {
    const m = fakeManager();
    show({ phase: 'error', error: 'network' });
    const { user, panel } = await openSettings();
    await user.click(within(panel).getByRole('button', { name: 'Reintentar' }));
    expect(m.retry).toHaveBeenCalledOnce();
    show({ phase: 'error', error: 'storage-full' });
    expect(within(panel).queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });
});

describe('actualización de versión', () => {
  it('avisa, conserva el progreso y solo se aplica al pulsar el botón', async () => {
    const apply = vi.fn();
    pwaActions.applyUpdate = apply;
    show({ phase: 'ready' }, true);
    const { user, panel } = await openSettings();
    expect(within(panel).getByTestId('update-available')).toHaveTextContent(/progreso se conserva/);
    expect(apply).not.toHaveBeenCalled(); // nunca sola
    await user.click(within(panel).getByRole('button', { name: 'Actualizar la aplicación' }));
    expect(apply).toHaveBeenCalledOnce();
  });

  it('con un juego en pantalla el botón está desactivado (no interrumpe la partida)', async () => {
    show({ phase: 'ready' }, true);
    useUiStore.setState({ activeScene: 'AnimalsGuessScene' });
    const { panel } = await openSettings();
    expect(within(panel).getByRole('button', { name: 'Actualizar la aplicación' })).toBeDisabled();
  });

  it('sin actualización pendiente no hay aviso', async () => {
    show({ phase: 'ready' }, false);
    const { panel } = await openSettings();
    expect(within(panel).queryByTestId('update-available')).toBeNull();
  });
});

describe('indicador en la bienvenida', () => {
  it.each([
    [
      { phase: 'downloading' as const, progress: { ...base.progress, done: 5 } },
      'Descargando 50 %',
    ],
    [{ phase: 'ready' as const }, '✓ Sin conexión: listo'],
    [{ phase: 'error' as const, error: 'network' as const }, 'Descarga incompleta'],
  ])('muestra %j', (patch, text) => {
    show(patch);
    renderRoute('/');
    expect(screen.getByTestId('offline-badge')).toHaveTextContent(text);
    expect(screen.getByTestId('offline-badge').tagName).not.toBe('BUTTON');
  });

  it('en reposo, comprobando o sin soporte no muestra nada', () => {
    for (const phase of ['checking', 'idle', 'unsupported'] as const) {
      show({ phase });
      const { unmount } = renderRoute('/');
      expect(screen.queryByTestId('offline-badge')).toBeNull();
      unmount();
    }
  });
});
