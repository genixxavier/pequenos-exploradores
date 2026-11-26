import { useId, type ReactNode } from 'react';
import { cx } from '@ui/cx';
import { CheckIcon, CloseIcon } from './icons';

export interface ToggleProps {
  label: string;
  icon?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/**
 * Interruptor táctil (role="switch"). El estado se ve por posición Y por icono (✓ / ✕),
 * no solo por color. Se opera con toque, Espacio o Enter.
 */
export function Toggle({ label, icon, checked, onChange }: ToggleProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-6">
      <span
        id={id}
        className="font-display text-label text-deep-nature flex items-center gap-4 font-bold"
      >
        {icon && <span className="text-[44px]">{icon}</span>}
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        onClick={() => {
          onChange(!checked);
        }}
        className={cx(
          'focus-ring rounded-pill border-card-edge relative h-[84px] w-[156px] flex-none border-4 transition-colors duration-150',
          checked ? 'bg-nature' : 'bg-mint',
        )}
      >
        <span
          aria-hidden="true"
          className={cx(
            'rounded-pill absolute top-1 grid size-[68px] place-items-center bg-white text-[36px] shadow-[0_4px_0_var(--color-card-edge)] transition-[left] duration-150',
            checked ? 'text-deep-nature left-[76px]' : 'text-deep-fruit left-1',
          )}
        >
          {checked ? <CheckIcon /> : <CloseIcon />}
        </span>
      </button>
    </div>
  );
}
