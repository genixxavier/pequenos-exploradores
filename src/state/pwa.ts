import { appAudio } from '@infra/audio/appAudio';
import { OfflineManager, loadMediaManifest, registerServiceWorker } from '@infra/pwa';
import { isSafeToUpdate, pwaActions, useOfflineStore } from './offlineStore';
import { useUiStore } from './uiStore';

/**
 * Arranca la PWA: registra el Service Worker, vigila la conectividad y orquesta la descarga
 * controlada de los MP3. Llamar una sola vez al arrancar la app.
 */
export function setupPwa(base: string = import.meta.env.BASE_URL): void {
  const handle = registerServiceWorker({
    base,
    onUpdateAvailable: () => {
      useOfflineStore.getState().setUpdateAvailable(true);
    },
  });

  const manager = new OfflineManager({
    base,
    hasServiceWorker: 'serviceWorker' in navigator,
    isSecureContext: window.isSecureContext,
    registered: handle.registered,
    caches: 'caches' in window ? window.caches : null,
    isOnline: () => navigator.onLine,
    storage: 'storage' in navigator ? navigator.storage : null,
  });

  pwaActions.manager = manager;
  pwaActions.applyUpdate = () => {
    // Nunca durante una partida: recargar la perdería.
    if (!isSafeToUpdate(window.location.hash, useUiStore.getState().activeScene)) return;
    handle.applyUpdate();
  };

  const store = useOfflineStore.getState();
  store.setOffline(manager.getState());
  manager.subscribe((s) => {
    useOfflineStore.getState().setOffline(s);
  });
  window.addEventListener('online', () => {
    manager.setOnline(true);
  });
  window.addEventListener('offline', () => {
    manager.setOnline(false);
  });
  void manager.init();

  // Con la PWA activa se conocen los MP3 que realmente existen: lo demás ni se pide.
  void handle.registered.then(async (ok) => {
    if (!ok) return;
    const list = await loadMediaManifest(
      base,
      fetch.bind(globalThis),
      'caches' in window ? window.caches : null,
    );
    if (list) appAudio.setKnownPaths(new Set(list.files.map((f) => `${base}${f.url}`)));
  });
}
