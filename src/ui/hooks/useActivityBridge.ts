import { useEffect, useState } from 'react';
import type { GuessSummary } from '@domain/index';
import { eventBus, type TargetRect } from '@game/EventBus';
import type { PlayStatus } from '@infra/audio/types';
import { useUiStore } from '@state/uiStore';

export interface ActivityBridge {
  targets: readonly TargetRect[];
  /** Pregunta actual (1-based) y total, en «adivina». */
  progress: { current: number; total: number } | null;
  summary: GuessSummary | null;
  /** Último animal tocado en «explora» y qué pasó con su audio. */
  lastTap: { animalId: string; audio: PlayStatus } | null;
  /** Respuestas registradas de la partida actual (aciertos y fallos, sin repetidas). */
  answers: { total: number; wrong: number; solved: number };
}

/** Refleja en React los eventos de la escena activa (Phaser nunca toca el store). */
export function useActivityBridge(): ActivityBridge {
  const [targets, setTargets] = useState<readonly TargetRect[]>([]);
  const [progress, setProgress] = useState<ActivityBridge['progress']>(null);
  const [summary, setSummary] = useState<GuessSummary | null>(null);
  const [lastTap, setLastTap] = useState<ActivityBridge['lastTap']>(null);
  const [answers, setAnswers] = useState<ActivityBridge['answers']>({
    total: 0,
    wrong: 0,
    solved: 0,
  });
  const setLast = useUiStore((s) => s.setLastGuessSummary);

  useEffect(() => {
    const offs = [
      eventBus.on('layout:targets', ({ targets: t }) => {
        setTargets(t);
      }),
      eventBus.on('guess:question', ({ index, total }) => {
        setSummary(null);
        if (index === 0) setAnswers({ total: 0, wrong: 0, solved: 0 });
        setProgress({ current: index + 1, total });
      }),
      eventBus.on('guess:complete', ({ summary: s }) => {
        setSummary(s);
        setLast(s);
      }),
      eventBus.on('explore:tap', ({ animalId, audio }) => {
        setLastTap({ animalId, audio });
      }),
      eventBus.on('guess:answer', ({ correct }) => {
        setAnswers((a) => ({
          total: a.total + 1,
          wrong: a.wrong + (correct ? 0 : 1),
          solved: a.solved + (correct ? 1 : 0),
        }));
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, [setLast]);

  return { targets, progress, summary, lastTap, answers };
}
