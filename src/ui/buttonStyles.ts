import { cx } from './cx';

export type ButtonTone = 'nature' | 'joy' | 'sound' | 'fruit' | 'reward' | 'white' | 'soft';
export type ButtonSize = 'md' | 'lg' | 'xl';

/** Cada tono define cara, texto (contraste ≥ 4.5:1) y canto «físico» (--edge). */
const tones: Record<ButtonTone, string> = {
  nature: 'bg-nature text-on-nature [--edge:var(--color-nature-edge)]',
  joy: 'bg-joy text-on-joy [--edge:var(--color-joy-edge)]',
  sound: 'bg-sound text-on-sound [--edge:var(--color-sound-edge)]',
  fruit: 'bg-fruit text-on-fruit [--edge:var(--color-fruit-edge)]',
  reward: 'bg-reward text-on-reward [--edge:var(--color-reward-edge)]',
  white: 'bg-white text-deep-nature [--edge:var(--color-card-edge)]',
  soft: 'bg-blush text-on-blush [--edge:var(--color-peach-edge)]',
};

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-touch gap-3 px-10 text-label',
  lg: 'min-h-touch-lg gap-4 px-14 text-button',
  xl: 'min-h-40 gap-5 px-20 text-title',
};

export function buttonClass(tone: ButtonTone, size: ButtonSize, extra?: string): string {
  return cx(
    'focus-ring inline-flex items-center justify-center rounded-pill font-display font-bold select-none',
    'border-chunky border-white/80 shadow-[0_10px_0_0_var(--edge)] transition-transform duration-100',
    'active:translate-y-2 active:shadow-[0_2px_0_0_var(--edge)]',
    'disabled:opacity-60 disabled:shadow-none disabled:active:translate-y-0',
    tones[tone],
    sizes[size],
    extra,
  );
}

const roundTones = tones;

/** Botón circular de icono (volver, ajustes, cerrar). */
export function iconButtonClass(tone: ButtonTone = 'white', extra?: string): string {
  return cx(
    'focus-ring inline-grid size-touch place-items-center rounded-pill text-[56px] select-none',
    'border-chunky border-white shadow-[0_6px_0_0_var(--edge)] transition-transform duration-100',
    'active:translate-y-1 active:shadow-[0_2px_0_0_var(--edge)]',
    roundTones[tone],
    extra,
  );
}
