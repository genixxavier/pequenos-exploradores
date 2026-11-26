import { useEffect, useState } from 'react';
import { computeStage, type StageMetrics } from '@ui/stage';

const read = (): StageMetrics => computeStage(window.innerWidth, window.innerHeight);

/** Mantiene las métricas del escenario sincronizadas con el viewport. */
export function useStageMetrics(): StageMetrics {
  const [metrics, setMetrics] = useState<StageMetrics>(read);

  useEffect(() => {
    const update = () => {
      setMetrics(read());
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return metrics;
}
