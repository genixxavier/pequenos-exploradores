import { useId } from 'react';

export interface SliderProps {
  label: string;
  /** 0..1 */
  value: number;
  onChange: (value: number) => void;
}

/** Deslizador nativo (teclado: flechas, Inicio/Fin) con zona táctil alta. */
export function Slider({ label, value, onChange }: SliderProps) {
  const id = useId();
  const percent = Math.round(value * 100);
  return (
    <div className="flex items-center gap-8">
      <label htmlFor={id} className="font-display text-label text-deep-nature font-bold">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={percent}
        aria-valuetext={`${percent} %`}
        onChange={(e) => {
          onChange(Number(e.currentTarget.value) / 100);
        }}
        className="focus-ring min-h-touch flex-1"
      />
    </div>
  );
}
