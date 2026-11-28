/** Día local en formato `YYYY-MM-DD`. Las marcas temporales guardadas se truncan siempre a día. */
export function toDay(date: Date): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const today = (): string => toDay(new Date());
