import type { ReactNode } from 'react';
import { cx } from '@ui/cx';
import { useStageMetrics } from '@ui/hooks/useStageMetrics';

export type StageTone = 'nature' | 'mint' | 'cream' | 'lavender' | 'sky';

const bg: Record<StageTone, string> = {
  nature: 'bg-nature',
  mint: 'bg-mint',
  cream: 'bg-cream',
  lavender: 'bg-lavender',
  sky: 'bg-sky',
};

export interface StageProps {
  tone?: StageTone;
  /** Capa superpuesta (modal): fondo translúcido y encima de todo. */
  overlay?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Escenario lógico: 1280×720 apaisado o 720×1280 vertical, escalado para encajar en cualquier
 * dispositivo sin recortar ni exigir girarlo. Los hijos se maquetan en píxeles lógicos.
 */
export function Stage({ tone = 'nature', overlay = false, className, children }: StageProps) {
  const { orientation, width, height, scale } = useStageMetrics();

  return (
    <div
      data-testid={overlay ? 'stage-overlay' : 'stage-root'}
      data-orientation={orientation}
      className={cx('fixed inset-0 overflow-hidden', overlay ? 'bg-ink/55 z-50' : bg[tone])}
    >
      <div
        data-testid="stage"
        data-scale={scale.toFixed(3)}
        className={cx('absolute top-1/2 left-1/2 overflow-hidden', !overlay && bg[tone], className)}
        style={{ width, height, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}
