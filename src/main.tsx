import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { buildAudioManifest, catalog } from '@content/index';
import { appAudio } from '@infra/audio/appAudio';
import { App } from './App';
import './styles/index.css';

// Audio: declara los MP3 del catálogo, se desbloquea con el primer gesto y se suspende en segundo plano.
appAudio.register(buildAudioManifest(catalog, import.meta.env.BASE_URL));
appAudio.installUnlockOnGesture(document);
appAudio.attachLifecycle(document);

const root = document.getElementById('root');
if (!root) throw new Error('Falta el elemento #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
