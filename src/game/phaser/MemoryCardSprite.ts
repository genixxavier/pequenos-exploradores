import type * as Phaser from 'phaser';
import { palette } from '@shared/tokens';
import { EMOJI_FONT, TEXT_FONT, hex } from './CardSprite';

export interface MemoryCardOptions {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Arte provisional (emoji) de la cara. */
  glyph: string;
  reducedMotion: boolean;
  /** Estado inicial (al reconstruir tras girar el dispositivo). */
  faceUp: boolean;
  matched: boolean;
  onPress: (index: number) => void;
}

/**
 * Carta de memoria: dorso morado con «?» y cara blanca con el arte. El estado real vive en el
 * dominio; esta clase solo dibuja y anima (con *reduced motion*, sin giro: cambio inmediato).
 */
export class MemoryCardSprite {
  readonly root: Phaser.GameObjects.Container;
  private readonly back: Phaser.GameObjects.Container;
  private readonly front: Phaser.GameObjects.Container;
  private readonly ring: Phaser.GameObjects.Graphics;
  private showing: boolean;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly o: MemoryCardOptions,
  ) {
    const { width: w, height: h } = o;
    const r = Math.min(w, h) * 0.14;

    const shadow = scene.add.graphics();
    shadow.fillStyle(hex(palette.ink), 0.18).fillRoundedRect(-w / 2, -h / 2 + 8, w, h, r);

    const backBg = scene.add.graphics();
    backBg.fillStyle(hex(palette.reward), 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    backBg.lineStyle(6, 0xffffff, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    const mark = scene.add
      .text(0, 0, '?', {
        fontFamily: TEXT_FONT,
        fontStyle: '800',
        fontSize: `${Math.round(h * 0.5)}px`,
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.back = scene.add.container(0, 0, [backBg, mark]);

    const frontBg = scene.add.graphics();
    frontBg.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    frontBg.lineStyle(6, hex(palette.nature), 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    const glyph = scene.add
      .text(0, 0, o.glyph, { fontFamily: EMOJI_FONT, fontSize: `${Math.round(h * 0.55)}px` })
      .setOrigin(0.5);
    this.front = scene.add.container(0, 0, [frontBg, glyph]);

    this.ring = scene.add.graphics().setAlpha(0);
    this.ring
      .lineStyle(10, hex(palette.joy), 1)
      .strokeRoundedRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16, r + 6);

    this.showing = o.faceUp || o.matched;
    this.back.setVisible(!this.showing);
    this.front.setVisible(this.showing);
    if (o.matched) this.ring.setAlpha(1);

    this.root = scene.add.container(o.x + w / 2, o.y + h / 2, [
      shadow,
      this.back,
      this.front,
      this.ring,
    ]);
    this.root.setSize(w, h);
    this.root.setInteractive({ useHandCursor: true });
    this.root.on('pointerup', () => {
      o.onPress(o.index);
    });
  }

  reveal(): void {
    this.flipTo(true);
  }

  hide(): void {
    this.flipTo(false);
  }

  /** Pareja encontrada: se queda boca arriba, con anillo, y da un saltito. */
  match(): void {
    this.ring.setAlpha(1);
    const { scene, root } = this;
    if (this.o.reducedMotion) return;
    const y = root.y;
    scene.tweens.add({
      targets: root,
      y: y - 24,
      duration: 160,
      yoyo: true,
      repeat: 1,
      ease: 'Quad.easeOut',
      onComplete: () => {
        root.setY(y);
      },
    });
  }

  private flipTo(faceUp: boolean): void {
    if (this.showing === faceUp) return;
    this.showing = faceUp;
    const swap = (): void => {
      this.back.setVisible(!faceUp);
      this.front.setVisible(faceUp);
    };
    if (this.o.reducedMotion) {
      swap();
      return;
    }
    const { scene, root } = this;
    scene.tweens.add({
      targets: root,
      scaleX: 0,
      duration: 90,
      onComplete: () => {
        swap();
        scene.tweens.add({ targets: root, scaleX: 1, duration: 90 });
      },
    });
  }
}
