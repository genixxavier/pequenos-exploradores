import type * as Phaser from 'phaser';
import { palette } from '@shared/tokens';
import type { ActivityItem } from '../../activities/content';
import type { TargetRect } from '../../EventBus';
import { GuessController, type GuessCues, type GuessView } from '../../activities/GuessController';
import type { GameServices } from '../../services';
import { ActivityScene } from '../ActivityScene';
import { CardSprite, EMOJI_FONT, hex } from '../CardSprite';
import { gridLayout } from '../layout';

const REPEAT_RADIUS = 64;
const DOT = 16;

interface ViewState {
  index: number;
  total: number;
  optionIds: readonly string[];
  dimmed: Set<string>;
  glowing: string | null;
  solved: Set<string>;
  promptPlaying: boolean;
  complete: boolean;
}

/**
 * «Adivina» común a animales y frutas: suena la pista grabada y las opciones no llevan nombre.
 * La escena solo dibuja: las reglas viven en `GuessController` y en el dominio. Cada mundo la
 * instancia con su contenido (`AnimalsGuessScene`, `FruitsGuessScene`).
 */
export class GuessScene extends ActivityScene {
  private cards = new Map<string, CardSprite>();
  private controller: GuessController | null = null;
  private repeatRing: Phaser.GameObjects.Graphics | null = null;
  private state: ViewState = {
    index: 0,
    total: 0,
    optionIds: [],
    dimmed: new Set(),
    glowing: null,
    solved: new Set(),
    promptPlaying: false,
    complete: false,
  };

  constructor(
    key: string,
    services: GameServices,
    private readonly items: readonly ActivityItem[],
    private readonly border: string,
    private readonly cues?: GuessCues,
  ) {
    super(key, services);
  }

  protected build(): void {
    const { width, height } = this.scale;
    const s = this.state;
    this.cards = new Map();
    this.drawProgress(width);

    const centerY = 44 + REPEAT_RADIUS + 16;
    const rect = (id: string, kind: TargetRect['kind'], b: Box): TargetRect => ({ id, kind, ...b });
    const repeatBox = {
      x: width / 2 - REPEAT_RADIUS,
      y: centerY - REPEAT_RADIUS,
      width: REPEAT_RADIUS * 2,
      height: REPEAT_RADIUS * 2,
    };
    const targets: TargetRect[] = [];
    if (!s.complete) {
      targets.push(rect('repeat', 'repeat', repeatBox));
      this.drawRepeat(width / 2, centerY);
    }

    if (s.optionIds.length > 0 && !s.complete) {
      const top = centerY + REPEAT_RADIUS + 24;
      const boxes = gridLayout(s.optionIds.length, width, height, {
        gap: 32,
        margin: 24,
        top,
        maxSide: 260,
      });
      s.optionIds.forEach((id, i) => {
        const box = boxes[i];
        if (!box) return;
        const card = new CardSprite(this, {
          ...box,
          id,
          glyph: this.items.find((i) => i.id === id)?.glyph ?? '❔',
          border: this.border,
          reducedMotion: this.reducedMotion,
          onPress: (pressed) => {
            void this.controller?.select(pressed);
          },
        });
        if (s.dimmed.has(id)) card.dim();
        if (s.glowing === id) card.glow();
        this.cards.set(id, card);
        targets.push(rect(id, 'item', box));
      });
    }
    this.publishTargets(targets);
  }

  protected onReady(): void {
    const rng = this.services.rng ?? Math.random;
    this.controller = new GuessController({
      ...(this.cues ? { cues: this.cues } : {}),
      items: this.items,
      audio: this.services.audio,
      bus: this.services.bus,
      view: this.makeView(),
      rng,
    });
    this.onCleanup(
      this.services.bus.on('cmd:activate', ({ id }) => {
        if (id === 'repeat') void this.controller?.repeat();
        else void this.controller?.select(id);
      }),
    );
    this.onCleanup(
      this.services.bus.on('cmd:restart', () => {
        this.state = { ...this.state, solved: new Set(), complete: false, glowing: null };
        this.controller?.restart();
      }),
    );
    this.controller.start();
  }

  protected onShutdown(): void {
    this.controller?.dispose();
    this.controller = null;
  }

  private rebuild(): void {
    this.tweens.killAll();
    this.children.removeAll(true);
    this.build();
  }

  private makeView(): GuessView {
    const s = this.state;
    return {
      showQuestion: ({ index, total, optionIds }) => {
        Object.assign(s, {
          index,
          total,
          optionIds,
          dimmed: new Set<string>(),
          glowing: null,
          complete: false,
        });
        this.rebuild();
      },
      wobble: (id) => this.cards.get(id)?.wobble(),
      dim: (id) => {
        s.dimmed.add(id);
        this.cards.get(id)?.dim();
      },
      glow: (id) => {
        s.glowing = id;
        this.cards.get(id)?.glow();
      },
      celebrate: (id) => {
        s.solved.add(`${s.index}`);
        for (const [other, card] of this.cards) if (other !== id) card.disable();
        const card = this.cards.get(id);
        card?.jump();
        card?.setRing(true);
        if (card) this.sparkle(card.center.x, card.center.y);
        this.rebuildProgressOnly();
      },
      setPromptPlaying: (on) => {
        s.promptPlaying = on;
        this.repeatRing?.setAlpha(on ? 1 : 0);
      },
      showComplete: () => {
        s.complete = true;
        this.rebuild();
        this.sparkle(this.scale.width / 2, this.scale.height / 2, 24);
      },
    };
  }

  private progressDots: Phaser.GameObjects.Graphics | null = null;

  private rebuildProgressOnly(): void {
    this.progressDots?.destroy();
    this.drawProgress(this.scale.width);
  }

  private drawProgress(width: number): void {
    const { total, solved } = this.state;
    const g = this.add.graphics();
    const gap = 16;
    const rowW = total * DOT * 2 + (total - 1) * gap;
    for (let i = 0; i < total; i++) {
      const cx = (width - rowW) / 2 + DOT + i * (DOT * 2 + gap);
      const done = solved.has(`${i}`);
      g.fillStyle(done ? hex(palette.joy) : 0xffffff, 1).fillCircle(cx, 28, DOT);
      g.lineStyle(5, done ? hex(palette.fruit) : hex(palette.sound), 1).strokeCircle(cx, 28, DOT);
    }
    this.progressDots = g;
  }

  private drawRepeat(cx: number, cy: number): void {
    const r = REPEAT_RADIUS;
    const container = this.add.container(cx, cy);
    const shadow = this.add.graphics();
    shadow.fillStyle(hex(palette.ink), 0.2).fillCircle(0, 8, r);
    const disc = this.add.graphics();
    disc.fillStyle(hex(palette.sound), 1).fillCircle(0, 0, r);
    disc.lineStyle(6, 0xffffff, 1).strokeCircle(0, 0, r);
    this.repeatRing = this.add
      .graphics()
      .lineStyle(10, hex(palette.joy), 1)
      .strokeCircle(0, 0, r + 10)
      .setAlpha(this.state.promptPlaying ? 1 : 0);
    const icon = this.add
      .text(0, 0, '🔊', { fontFamily: EMOJI_FONT, fontSize: '64px' })
      .setOrigin(0.5);
    container.add([shadow, disc, this.repeatRing, icon]);
    container.setSize(r * 2, r * 2);
    container.setInteractive({ useHandCursor: true });
    container.on('pointerup', () => {
      void this.controller?.repeat();
    });
  }

  private sparkle(x: number, y: number, count = 10): void {
    const colors = [palette.joy, palette.nature, palette.sound, palette.fruit, palette.reward];
    const reduced = this.reducedMotion;
    for (let i = 0; i < count; i++) {
      const star = this.add.star(x, y, 5, 6, 14, hex(colors[i % colors.length] ?? palette.joy));
      const angle = (Math.PI * 2 * i) / count;
      const dist = reduced ? 0 : 90 + (i % 3) * 30;
      this.tweens.add({
        targets: star,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: { from: 1, to: 0 },
        duration: reduced ? 400 : 800,
        onComplete: () => {
          star.destroy();
        },
      });
    }
  }
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
