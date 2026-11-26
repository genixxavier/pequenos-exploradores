import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Indicador visual temporal (p. ej. «está sonando») para las maquetas.
 * No reproduce audio: solo demuestra la alternativa visual al sonido.
 */
export function useVisualPulse(durationMs = 1400) {
  const [active, setActive] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  const pulse = useCallback(
    (id: string) => {
      clearTimeout(timer.current);
      setActive(id);
      timer.current = setTimeout(() => {
        setActive(null);
      }, durationMs);
    },
    [durationMs],
  );

  return { active, pulse };
}
