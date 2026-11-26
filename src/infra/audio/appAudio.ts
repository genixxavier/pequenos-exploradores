import { AudioManager } from './AudioManager';
import { WebAudioBackend } from './WebAudioBackend';

/**
 * Instancia única de la aplicación, compartida por las pantallas React y las escenas de Phaser.
 * El AudioContext no se crea al importar este módulo, solo al desbloquear con un gesto.
 */
export const appAudio = new AudioManager({ backend: new WebAudioBackend() });
