import { STAGE_SIZE } from '@shared/tokens';

export type Orientation = 'landscape' | 'portrait';

export interface StageMetrics {
  orientation: Orientation;
  width: number;
  height: number;
  /** Factor con el que el escenario lógico encaja en el viewport (sin recortar). */
  scale: number;
}

/** Cuánto puede estirarse el escenario lógico por eje para evitar bandas en pantallas alargadas. */
export const STAGE_STRETCH_LIMIT = 1.25;

/**
 * Calcula el escenario lógico para un viewport. Misma regla que la media query `orientation`
 * (vertical cuando alto >= ancho), para que las variantes `portrait:` de Tailwind coincidan.
 *
 * El escenario base es 1280×720 (apaisado) o 720×1280 (vertical). Si el dispositivo tiene otra
 * proporción (p. ej. móviles 19,5:9 o tablets 4:3) el eje sobrante se amplía hasta un 25 % en
 * lugar de dejar bandas; más allá de eso se centra con márgenes. El usuario nunca necesita girar.
 */
export function computeStage(viewportWidth: number, viewportHeight: number): StageMetrics {
  const orientation: Orientation = viewportHeight >= viewportWidth ? 'portrait' : 'landscape';
  const base = STAGE_SIZE[orientation];
  const aspect = viewportWidth / viewportHeight;
  const baseAspect = base.width / base.height;

  let width: number = base.width;
  let height: number = base.height;
  if (Number.isFinite(aspect) && aspect > 0) {
    if (aspect > baseAspect) {
      width = Math.min(
        Math.round(base.width * STAGE_STRETCH_LIMIT),
        Math.round(base.height * aspect),
      );
    } else {
      height = Math.min(
        Math.round(base.height * STAGE_STRETCH_LIMIT),
        Math.round(base.width / aspect),
      );
    }
  }

  const scale = Math.min(viewportWidth / width, viewportHeight / height);
  return { orientation, width, height, scale: Number.isFinite(scale) && scale > 0 ? scale : 1 };
}
