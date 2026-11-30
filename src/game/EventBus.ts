import type { GuessSummary, MemorySummary } from '@domain/index';
import type { PlayStatus } from '@infra/audio/types';
import { TypedEmitter } from '@shared/typedEmitter';

/**
 * Eventos entre React y Phaser (ARCHITECTURE §9). Phaser nunca lee el store directamente:
 * emite aquí y la UI los refleja en Zustand.
 */
export interface GameEvents {
  'scene:ready': { key: string };
  'preload:start': { total: number };
  'preload:progress': {
    key: string;
    status: 'loaded' | 'missing' | 'failed';
    done: number;
    total: number;
  };
  'preload:complete': { loaded: number; missing: string[]; failed: string[] };
  'game:destroyed': undefined;
  /** Zonas tocables de la escena (coordenadas del canvas): la UI las usa para el acceso por teclado. */
  'layout:targets': { targets: TargetRect[] };
  'explore:tap': { itemId: string; audio: PlayStatus };
  'guess:question': { index: number; total: number };
  'guess:answer': {
    index: number;
    total: number;
    targetId: string;
    chosenId: string;
    correct: boolean;
    firstTry: boolean;
    wrongAttempts: number;
  };
  'guess:complete': { summary: GuessSummary };
  'memory:progress': { matched: number; pairs: number; failed: number };
  'memory:complete': { summary: MemorySummary };
  /** Órdenes React → Phaser (teclado y lectores de pantalla). */
  'cmd:activate': { id: string };
  'cmd:restart': undefined;
  /** La pantalla del juego se cierra (síncrono, antes de destruir el motor): las escenas se detienen ya. */
  'host:unmount': undefined;
}

/** Zona tocable expuesta por una escena. `id` es un animal o una fruta, o `repeat` (repetir el sonido). */
export interface TargetRect {
  id: string;
  kind: 'item' | 'repeat';
  x: number;
  y: number;
  width: number;
  height: number;
}

export type GameEventBus = TypedEmitter<GameEvents>;

export const createEventBus = (): GameEventBus => new TypedEmitter<GameEvents>();

/** Bus único de la aplicación. */
export const eventBus: GameEventBus = createEventBus();
