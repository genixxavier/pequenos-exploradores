import type * as Phaser from 'phaser';
import { glyphOf } from '@shared/placeholderArt';
import { palette } from '@shared/tokens';

export const hex = (color: string): number => Number.parseInt(color.slice(1), 16);

export const EMOJI_FONT = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
export const TEXT_FONT = "Nunito, 'Fredoka', sans-serif";

export interface CardOptions {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Nombre bajo el animal (solo en «Conoce a los animales»). */
  label?: string;
  border: string;
  reducedMotion: boolean;
  onPress: (id: string) => void;
}

/**
 * Tarjeta de animal (arte PROVISIONAL: emoji). Se dibuja con formas y texto de Phaser;
 * las animaciones respetan `reducedMotion` (sin desplazamientos: solo cambios de opacidad).
 */
export class CardSprite {
  readonly root: Phaser.GameObjects.Container;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly badge: Phaser.GameObjects.Text;
  private glowTween: Phaser.Tweens.Tween | null = null;
  private disabled = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly o: CardOptions,
  ) {
    const { width: w, height: h } = o;
    const r = Math.min(w, h) * 0.14;
    const shadow = scene.add.graphics();
    shadow.fillStyle(hex(palette.ink), 0.18).fillRoundedRect(-w / 2, -h / 2 + 8, w, h, r);
    const bg = scene.add.graphics();
    bg.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    bg.lineStyle(6, hex(o.border), 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    this.ring = scene.add.graphics().setAlpha(0);
    this.ring
      .lineStyle(10, hex(palette.joy), 1)
      .strokeRoundedRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16, r + 6);

    const labelH = o.label ? h * 0.22 : 0;
    const glyph = scene.add
      .text(0, -labelH / 2, glyphOf(o.id), {
        fontFamily: EMOJI_FONT,
        fontSize: `${Math.round((h - labelH) * 0.62)}px`,
      })
      .setOrigin(0.5);
    const parts: Phaser.GameObjects.GameObject[] = [shadow, bg, this.ring, glyph];
    if (o.label) {
      parts.push(
        scene.add
          .text(0, h / 2 - labelH * 0.62, o.label, {
            fontFamily: TEXT_FONT,
            fontStyle: '800',
            fontSize: `${Math.round(Math.min(34, labelH * 0.7))}px`,
            color: palette.ink,
          })
          .setOrigin(0.5),
      );
    }
    this.badge = scene.add
      .text(0, h / 2 - 22, 'Audio faltante', {
        fontFamily: TEXT_FONT,
        fontStyle: '800',
        fontSize: '18px',
        color: '#ffffff',
        backgroundColor: palette.ink,
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5)
      .setVisible(false);
    parts.push(this.badge);

    this.root = scene.add.container(o.x + w / 2, o.y + h / 2, parts);
    this.root.setSize(w, h);
    this.root.setInteractive({ useHandCursor: true });
    this.root.on('pointerup', () => {
      if (!this.disabled) o.onPress(o.id);
    });
  }

  get id(): string {
    return this.o.id;
  }

  bounce(): void {
    const { scene, root } = this;
    if (this.o.reducedMotion) {
      scene.tweens.add({ targets: root, alpha: 0.6, duration: 120, yoyo: true });
      return;
    }
    scene.tweens.add({
      targets: root,
      scale: 1.12,
      angle: { from: -4, to: 4 },
      duration: 130,
      yoyo: true,
      repeat: 1,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        root.setScale(1).setAngle(0);
      },
    });
  }

  wobble(): void {
    const { scene, root } = this;
    if (this.o.reducedMotion) return;
    scene.tweens.add({
      targets: root,
      angle: { from: -3, to: 3 },
      duration: 90,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        root.setAngle(0);
      },
    });
  }

  jump(): void {
    const { scene, root } = this;
    if (this.o.reducedMotion) {
      this.setRing(true);
      return;
    }
    const y = root.y;
    scene.tweens.add({
      targets: root,
      y: y - 36,
      scale: 1.15,
      duration: 200,
      yoyo: true,
      repeat: 2,
      ease: 'Quad.easeOut',
      onComplete: () => {
        root.setY(y).setScale(1);
      },
    });
  }

  setRing(on: boolean): void {
    this.ring.setAlpha(on ? 1 : 0);
  }

  dim(): void {
    this.disabled = true;
    this.root.setAlpha(0.4);
    this.root.disableInteractive();
  }

  disable(): void {
    this.disabled = true;
  }

  glow(): void {
    this.setRing(true);
    if (this.o.reducedMotion || this.glowTween) return;
    this.glowTween = this.scene.tweens.add({
      targets: this.root,
      scale: 1.06,
      duration: 450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  markMissing(): void {
    this.badge.setVisible(true);
  }

  get center(): { x: number; y: number } {
    return { x: this.root.x, y: this.root.y };
  }
}
