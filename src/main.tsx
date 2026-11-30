import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { buildAudioManifest, catalog } from '@content/index';
import { appAudio } from '@infra/audio/appAudio';
import { appStorage } from '@infra/storage/appStorage';
import { setupPersistence } from '@state/persistence';
import { setupPwa } from '@state/pwa';
import { App } from './App';
import './styles/index.css';

// Audio: declara los MP3 del catálogo, se desbloquea con el primer gesto y se suspende en segundo plano.
appAudio.register(buildAudioManifest(catalog, import.meta.env.BASE_URL));
appAudio.installUnlockOnGesture(document);
appAudio.attachLifecycle(document);

// Persistencia: carga el guardado (con migración/recuperación) antes de pintar y lo mantiene al día.
setupPersistence(appStorage);

// PWA: Service Worker, descarga controlada de los MP3 y avisos de actualización.
setupPwa();

const root = document.getElementById('root');
if (!root) throw new Error('Falta el elemento #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
