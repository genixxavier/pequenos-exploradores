/**
 * Service Worker de la PWA (vite-plugin-pwa, estrategia `injectManifest`).
 *
 *  1. PRECACHÉ de la aplicación (HTML, JS, CSS, fuentes, iconos): lo inyecta Workbox en el build.
 *  2. MULTIMEDIA (MP3): NO se precachea aquí. La app los descarga de forma controlada a la Cache
 *     API (con progreso y verificación) y este worker solo los SIRVE desde esa caché; si no están,
 *     va a la red.
 *  3. Actualización «por aviso»: el worker nuevo queda esperando y solo se activa cuando la app
 *     lo ordena (`SKIP_WAITING`). Así una actualización nunca interrumpe una partida.
 *
 * No toca `localStorage` (un worker no tiene acceso).
 */
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

interface WorkerScope {
  __WB_MANIFEST: { url: string; revision: string | null }[];
  skipWaiting: () => Promise<void>;
  addEventListener: (type: 'message', listener: (event: MessageEvent) => void) => void;
}

const sw = self as unknown as WorkerScope;

// Workbox busca literalmente `self.__WB_MANIFEST` para inyectar la lista de archivos.
precacheAndRoute((self as unknown as WorkerScope).__WB_MANIFEST);
cleanupOutdatedCaches();

// SPA con rutas por hash: toda navegación se resuelve con el index precacheado (funciona offline).
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

// MP3: primero la caché descargada por la app (de cualquier versión), si no, la red.
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.includes('/assets/audio/'),
  async ({ request }) => {
    const cached = await caches.match(request.url);
    return cached ?? fetch(request);
  },
);

sw.addEventListener('message', (event) => {
  const data: unknown = event.data;
  if (typeof data === 'object' && data !== null && 'type' in data && data.type === 'SKIP_WAITING')
    void sw.skipWaiting();
});
