import { cx } from '@ui/cx';

export interface ProgressBarProps {
  value: number;
  max: number;
  /** Nombre accesible, p. ej. «Progreso de la ronda». */
  label: string;
  className?: string;
}

/** Barra de progreso no textual. El valor se limita a [0, max]. */
export function ProgressBar({ value, max, label, className }: ProgressBarProps) {
  const safeMax = Math.max(1, max);
  const safeValue = Math.min(Math.max(0, value), safeMax);
  const percent = (safeValue / safeMax) * 100;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={safeValue}
      aria-valuetext={`${safeValue} de ${safeMax}`}
      className={cx(
        'rounded-pill bg-peach border-peach-edge h-8 w-full overflow-hidden border-4',
        className,
      )}
    >
      <div
        data-testid="progress-fill"
        className="rounded-pill bg-nature h-full transition-[width] duration-300"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
