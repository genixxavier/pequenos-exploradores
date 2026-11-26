export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GridOptions {
  gap: number;
  margin: number;
  /** Alto reservado arriba (p. ej. botón de repetir). */
  top?: number;
  /** Alto reservado abajo. */
  bottom?: number;
  /** Lado máximo de una tarjeta. */
  maxSide?: number;
  /** Relación ancho/alto de cada tarjeta. */
  aspect?: number;
}

/**
 * Distribuye `count` tarjetas centradas en un área, eligiendo columnas/filas para que las
 * tarjetas sean lo más grandes posible. Es pura para poder probarla sin Phaser.
 */
export function gridLayout(
  count: number,
  width: number,
  height: number,
  { gap, margin, top = 0, bottom = 0, maxSide = 260, aspect = 1 }: GridOptions,
): Box[] {
  if (count <= 0) return [];
  const availW = width - 2 * margin;
  const availH = height - top - bottom - 2 * margin;
  let best = { cols: 1, w: 0, h: 0 };
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const cellW = (availW - gap * (cols - 1)) / cols;
    const cellH = (availH - gap * (rows - 1)) / rows;
    const w = Math.max(0, Math.min(cellW, cellH * aspect, maxSide * aspect));
    if (w > best.w) best = { cols, w, h: w / aspect };
  }
  const { cols, w, h } = best;
  const rows = Math.ceil(count / cols);
  const gridH = rows * h + (rows - 1) * gap;
  const y0 = top + margin + (availH - gridH) / 2;
  const boxes: Box[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? count - row * cols : cols;
    const rowW = inRow * w + (inRow - 1) * gap;
    const x0 = (width - rowW) / 2;
    boxes.push({ x: x0 + (i % cols) * (w + gap), y: y0 + row * (h + gap), width: w, height: h });
  }
  return boxes;
}
