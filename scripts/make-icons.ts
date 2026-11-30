/**
 * Genera los iconos de la PWA (arte ORIGINAL, sin fuentes externas) renderizando un SVG con
 * Chromium (el de Playwright). Salida: public/icons/*.png y public/favicon.svg.
 * Uso: pnpm icons
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const OUT = resolve(process.cwd(), 'public/icons');
const GREEN = '#65B741';
const JOY = '#FFD166';
const SOUND = '#4DB7E5';
const INK = '#2B2D42';

/** Estrella de 5 puntas centrada en (0,0) con radio exterior `r`. */
const star = (r: number): string => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    return `${(Math.cos(a) * rad).toFixed(1)},${(Math.sin(a) * rad).toFixed(1)}`;
  });
  return pts.join(' ');
};

/**
 * Icono: fondo verde, círculo blanco con una estrella amarilla y ondas de sonido azules.
 * `scale` encoge el dibujo para la zona segura de los iconos «maskable» (80 %).
 */
function svg(size: number, { maskable, rounded }: { maskable: boolean; rounded: boolean }): string {
  const s = maskable ? 0.74 : 1;
  const radius = rounded && !maskable ? size * 0.22 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${(radius / size) * 512}" fill="${GREEN}"/>
  <g transform="translate(256 256) scale(${s})">
    <circle r="170" fill="#fff"/>
    <circle r="170" fill="none" stroke="${INK}" stroke-opacity=".12" stroke-width="10"/>
    <polygon points="${star(92)}" transform="translate(-38 6)" fill="${JOY}" stroke="#E0A93A" stroke-width="10" stroke-linejoin="round"/>
    <path d="M 66 -42 q 34 42 0 84" fill="none" stroke="${SOUND}" stroke-width="18" stroke-linecap="round"/>
    <path d="M 98 -72 q 52 72 0 144" fill="none" stroke="${SOUND}" stroke-width="18" stroke-linecap="round"/>
  </g>
</svg>`;
}

mkdirSync(OUT, { recursive: true });
writeFileSync(
  resolve(process.cwd(), 'public/favicon.svg'),
  svg(512, { maskable: false, rounded: true }),
);

const targets = [
  { file: 'icon-192.png', size: 192, maskable: false, rounded: true },
  { file: 'icon-512.png', size: 512, maskable: false, rounded: true },
  { file: 'icon-maskable-512.png', size: 512, maskable: true, rounded: false },
  { file: 'apple-touch-icon.png', size: 180, maskable: true, rounded: false },
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const t of targets) {
    await page.setViewportSize({ width: t.size, height: t.size });
    await page.setContent(`<body style="margin:0;background:transparent">${svg(t.size, t)}</body>`);
    await page.screenshot({
      path: resolve(OUT, t.file),
      omitBackground: true,
      clip: { x: 0, y: 0, width: t.size, height: t.size },
    });
  }
} finally {
  await browser.close();
}
process.stdout.write(`Iconos generados en public/icons (${targets.length}) y public/favicon.svg\n`);
