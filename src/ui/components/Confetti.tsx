const pieces = [
  'left-[8%] top-[14%] bg-joy rotate-45 w-8 h-4',
  'left-[14%] top-[48%] bg-sound -rotate-12 w-9 h-4',
  'left-[5%] top-[70%] bg-sound rotate-90 w-4 h-9',
  'left-[30%] top-[3%] bg-joy -rotate-45 w-9 h-4',
  'left-[68%] top-[20%] bg-fruit rotate-[65deg] w-4 h-9',
  'right-[8%] top-[16%] bg-fruit -rotate-45 w-9 h-4',
  'right-[18%] top-[58%] bg-reward rotate-6 w-9 h-4',
  'right-[8%] top-[80%] bg-reward -rotate-45 w-4 h-9',
];

/**
 * Confeti decorativo. Con `animated` cae al aparecer, solo si el sistema permite movimiento
 * (`motion-safe`): con «reducir movimiento» queda estático.
 */
export function Confetti({ animated = false }: { animated?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {pieces.map((cls, i) => (
        <span
          key={cls}
          data-animated={animated ? 'true' : undefined}
          className={`rounded-pill absolute opacity-80 ${cls} ${animated ? 'motion-safe:animate-confetti-fall' : ''}`}
          style={animated ? { animationDelay: `${i * 120}ms` } : undefined}
        />
      ))}
    </div>
  );
}
