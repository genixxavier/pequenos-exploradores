import * as Phaser from 'phaser';
import { artName, isArtGlyph } from '@shared/artKeys';
import { EMOJI_FONT } from './CardSprite';

interface Pt {
  x: number;
  y: number;
}

const rotate = (p: Pt, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return { x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) };
};

/**
 * Contorno de media papaya (gota alargada, más ancha por abajo). `u` recorre de la punta (0) a la
 * base (1); `scale` encoge el contorno para la pulpa y la cavidad.
 */
function halfOutline(
  cx: number,
  cy: number,
  w: number,
  h: number,
  scale: number,
  deg: number,
): Phaser.Math.Vector2[] {
  const left: Pt[] = [];
  const right: Pt[] = [];
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const hw = (w / 2) * scale * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * (0.55 + 0.45 * u);
    const y = (u - 0.5) * h * scale;
    left.push({ x: -hw, y });
    right.unshift({ x: hw, y });
  }
  return [...left, ...right].map((p) => {
    const r = rotate(p, deg);
    return new Phaser.Math.Vector2(cx + r.x, cy + r.y);
  });
}

/**
 * PAPAYA (arte original, provisional): dos mitades —la de atrás asoma— con piel verde, pulpa
 * naranja, cavidad clara y semillas negras. Se dibuja en un cuadrado de lado `size` centrado en 0,0.
 */
function drawPapaya(scene: Phaser.Scene, size: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const w = size * 0.62;
  const h = size * 0.95;

  const half = (cx: number, cy: number, deg: number, back: boolean) => {
    const skin = back ? 0x3f7a28 : 0x4e8f2f;
    const flesh = back ? 0xf08a00 : 0xff9d1c;
    g.fillStyle(skin, 1).fillPoints(halfOutline(cx, cy, w, h, 1, deg), true);
    g.fillStyle(flesh, 1).fillPoints(halfOutline(cx, cy, w, h, 0.9, deg), true);
    // Cavidad central, más clara.
    g.fillStyle(back ? 0xffa733 : 0xffc04d, 1).fillPoints(
      halfOutline(cx, cy + h * 0.02, w, h, 0.62, deg),
      true,
    );
    // Semillas negras con un brillo pequeño.
    const seeds: [number, number][] = [
      [-0.1, -0.12],
      [0.1, -0.06],
      [-0.12, 0.02],
      [0.08, 0.08],
      [-0.06, 0.14],
      [0.12, 0.18],
      [-0.14, 0.24],
      [0.02, 0.26],
    ];
    for (const [sx, sy] of seeds) {
      const p = rotate({ x: sx * w, y: sy * h }, deg);
      const x = cx + p.x;
      const y = cy + p.y;
      g.fillStyle(0x1b1b1b, 1).fillEllipse(x, y, w * 0.13, w * 0.17);
      g.fillStyle(0xffffff, 0.55).fillEllipse(x - w * 0.02, y - w * 0.03, w * 0.03, w * 0.04);
    }
  };

  half(-size * 0.1, -size * 0.04, 14, true); // mitad de atrás
  half(size * 0.07, size * 0.02, -12, false); // mitad de delante

  // Brillo de la pulpa y rabito.
  g.fillStyle(0xffffff, 0.3).fillEllipse(size * 0.0, -size * 0.2, w * 0.08, h * 0.2);
  g.fillStyle(0x6aa840, 1).fillRect(size * 0.2, -size * 0.5, size * 0.07, size * 0.05);
  return g;
}

const DRAWERS: Record<string, (scene: Phaser.Scene, size: number) => Phaser.GameObjects.Graphics> =
  {
    papaya: drawPapaya,
  };

/**
 * Crea el arte de un elemento: texto con emoji o, si el glifo es `art:<nombre>`, un dibujo
 * vectorial. `size` es el alto aproximado en píxeles; el objeto queda centrado en (0, 0).
 */
export function createArt(
  scene: Phaser.Scene,
  glyph: string,
  size: number,
  y = 0,
): Phaser.GameObjects.GameObject {
  const draw = isArtGlyph(glyph) ? DRAWERS[artName(glyph)] : undefined;
  if (draw) {
    return draw(scene, size).setPosition(0, y);
  }
  return scene.add
    .text(0, y, glyph, { fontFamily: EMOJI_FONT, fontSize: `${Math.round(size)}px` })
    .setOrigin(0.5);
}
