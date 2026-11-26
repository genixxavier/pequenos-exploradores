import type { AudioManager } from '@infra/audio/AudioManager';
import type { PreloadReport } from '@infra/audio/types';
import type { GameEventBus } from '../EventBus';

export interface PreloadDeps {
  audio: Pick<AudioManager, 'preload' | 'keys'>;
  bus: GameEventBus;
  keys?: readonly string[];
}

/**
 * Lógica de precarga sin dependencia de Phaser (probable en jsdom).
 * Un recurso faltante NO detiene el juego: se anota en `preload:complete.missing`.
 */
export async function runPreload(deps: PreloadDeps, signal?: AbortSignal): Promise<PreloadReport> {
  const keys = deps.keys ?? deps.audio.keys();
  deps.bus.emit('preload:start', { total: keys.length });
  const report = await deps.audio.preload(keys, {
    ...(signal ? { signal } : {}),
    onProgress: (p) => {
      deps.bus.emit('preload:progress', p);
    },
  });
  if (!report.aborted) {
    deps.bus.emit('preload:complete', {
      loaded: report.loaded.length,
      missing: report.missing,
      failed: report.failed,
    });
  }
  return report;
}
