import { Workbox } from 'workbox-window';

export interface ServiceWorkerHandle {
  /** `true` cuando el Service Worker quedó registrado; `false` si no hay soporte o falló. */
  registered: Promise<boolean>;
  /** Activa el worker que espera y recarga. Solo debe llamarse en un momento seguro. */
  applyUpdate: () => void;
}

export interface RegisterOptions {
  base: string;
  /** Hay un worker nuevo esperando (NO se activa solo: nunca interrumpe una partida). */
  onUpdateAvailable: () => void;
  /** Solo se registra en producción (en desarrollo el Service Worker estorbaría al HMR). */
  enabled?: boolean;
}

const NONE: ServiceWorkerHandle = {
  registered: Promise.resolve(false),
  applyUpdate: () => undefined,
};

/**
 * Registra `sw.js` con workbox-window. Actualización «por aviso»: el worker nuevo queda
 * esperando; `applyUpdate` le ordena activarse y, cuando toma el control, recarga la página.
 * `localStorage` no se toca (ni el worker ni el registro tienen nada que ver con él).
 * Un fallo de registro (modo privado, bloqueado, HTTP) se absorbe en silencio.
 */
export function registerServiceWorker({
  base,
  onUpdateAvailable,
  enabled = import.meta.env.PROD,
}: RegisterOptions): ServiceWorkerHandle {
  if (!enabled || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return NONE;

  const wb = new Workbox(`${base}sw.js`, { scope: base });
  wb.addEventListener('waiting', onUpdateAvailable);

  const registered = wb
    .register()
    .then(async (registration) => {
      if (!registration) return false;
      await navigator.serviceWorker.ready;
      return true;
    })
    .catch(() => false);

  return {
    registered,
    applyUpdate: () => {
      wb.addEventListener('controlling', () => {
        window.location.reload();
      });
      wb.messageSkipWaiting();
    },
  };
}
