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

/** Confeti estático y decorativo (sin animación: no interfiere con «reducir movimiento»). */
export function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {pieces.map((cls) => (
        <span key={cls} className={`rounded-pill absolute opacity-80 ${cls}`} />
      ))}
    </div>
  );
}
