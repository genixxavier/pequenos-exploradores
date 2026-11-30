import { render } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router';
import type { ReactElement } from 'react';
import { AudioProvider } from '@ui/audio/AudioProvider';
import { routes } from '@ui/routes';
import { createAudioHarness } from './helpers/audioHarness';

/**
 * Renderiza la app completa (RootLayout incluido) en una ruta, con un AudioManager de pruebas
 * (backend y red falsos). `available` = claves de audio cuyo MP3 «existe».
 */
export function renderRoute(path: string, available: readonly string[] = []) {
  const harness = createAudioHarness(available);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <AudioProvider audio={harness.audio}>
      <RouterProvider router={router} />
    </AudioProvider>,
  );
  return { router, ...harness, ...view };
}

/**
 * Igual que `renderRoute`, pero con el audio YA desbloqueado (como si el niño hubiera tocado
 * antes): las voces que arrancan solas al montar la pantalla solo suenan con audio desbloqueado.
 */
export async function renderRouteUnlocked(path: string, available: readonly string[] = []) {
  const harness = createAudioHarness(available);
  await harness.audio.unlock();
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <AudioProvider audio={harness.audio}>
      <RouterProvider router={router} />
    </AudioProvider>,
  );
  return { router, ...harness, ...view };
}

/** Renderiza un componente que necesita contexto de router (enlaces). */
export function renderWithRouter(ui: ReactElement) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}
