import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { TIMER_CONFIG } from '../timer/TimerConfig';
import { COLOR, CSS, OUTLINE, RADIUS } from '../theme/palette';

/** What a running effect needs each frame. Returns false once it is over. */
type Effect = (deltaMS: number) => boolean;

export interface RollbackOptions {
  /** Line under the spinner, such as "Restoring Iris to a stable state". */
  label: string;
  /** Milliseconds from 0 to 100 percent. */
  durationMs?: number;
  /** error turns the card red and makes the bar stutter. */
  tone?: 'app' | 'error';
}

export interface WriteOptions {
  /** Milliseconds fully on screen. */
  holdMs?: number;
  /** Size relative to the frame side. */
  size?: number;
  color?: string;
}

const CREAM = COLOR.paper;
const LINE = COLOR.line;
const TERRACOTTA = COLOR.accent;
const ALARM = COLOR.danger;

/**
 * Story effects drawn over the scene, under the popups: the app restoring Iris,
 * words written on the inside of the glass, a hard cut to black.
 * Nothing here takes a click.
 */
export class ScreenFx {
  /** Runs when an error-toned restore screen appears, so the game can play the error sound. */
  onError: (() => void) | null = null;

  readonly root = new Container({ label: 'screen-fx' });

  private side = 1;
  private readonly effects = new Set<Effect>();
  private readonly black = new Graphics();
  private blackAlpha = 0;
  /** Iris's grip on the clock, under the digits. Null hides it. */
  private readonly hold = new Container({ label: 'hold-gauge' });
  private readonly holdBar = new Graphics();
  private holdFraction: number | null = null;
  private holdShown = 0;
  private holdPulse = 0;

  constructor() {
    this.root.eventMode = 'none';
    this.hold.addChild(this.holdBar);
    this.hold.visible = false;
    this.root.addChild(this.hold, this.black);
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    this.drawBlack();
    this.drawHold();
  }

  /**
   * The gauge under the clock while Iris holds it. 1 is a full grip, 0 is gone.
   * Null hides it. The bar eases toward the new value. Just a bar: no words.
   */
  setHold(fraction: number | null): void {
    if (fraction === null) {
      this.holdFraction = null;
      this.hold.visible = false;
      return;
    }
    if (this.holdFraction === null) {
      this.holdShown = fraction;
    }
    this.holdFraction = Math.min(1, Math.max(0, fraction));
    this.hold.visible = true;
    this.drawHold();
  }

  update(deltaMS: number): void {
    if (this.holdFraction !== null) {
      this.holdShown += (this.holdFraction - this.holdShown) * Math.min(1, deltaMS / 160);
      this.holdPulse += deltaMS;
      this.drawHold();
    }
    for (const effect of [...this.effects]) {
      if (!effect(deltaMS)) {
        this.effects.delete(effect);
      }
    }
  }

  /** Removes every effect at once. */
  clear(): void {
    this.effects.clear();
    this.root.removeChildren().forEach((child) => {
      if (child !== this.black && child !== this.hold) {
        child.destroy({ children: true });
      }
    });
    this.root.addChild(this.hold, this.black);
    this.setHold(null);
    this.setBlack(0);
  }

  /** Covers the frame in black. 1 is opaque. */
  setBlack(alpha: number): void {
    this.blackAlpha = Math.min(1, Math.max(0, alpha));
    this.drawBlack();
  }

  /** Fades the black cover to a value. Resolves when it gets there. */
  fadeBlack(to: number, durationMs: number): Promise<void> {
    const from = this.blackAlpha;
    let elapsed = 0;
    return this.run((deltaMS) => {
      elapsed += deltaMS;
      const t = Math.min(1, elapsed / Math.max(1, durationMs));
      this.setBlack(from + (to - from) * t);
      return t < 1;
    });
  }

  /**
   * The app's restore screen: a dim frame, a card, a spinner, and a bar from 0 to 100.
   * Resolves once the card has gone again.
   */
  rollback(options: RollbackOptions): Promise<void> {
    const duration = options.durationMs ?? 3200;
    const error = options.tone === 'error';
    if (error) {
      this.onError?.();
    }
    const layer = new Container();
    const dim = new Graphics();
    const card = new Container();
    layer.addChild(dim, card);
    this.root.addChild(layer);

    const width = Math.min(420, this.side - 60);
    const height = 150;
    const plate = new Graphics();
    plate.roundRect(6, 6, width, height, RADIUS + 1).fill({ color: error ? ALARM : COLOR.ink });
    plate.roundRect(0, 0, width, height, RADIUS + 1).fill({ color: CREAM }).stroke({ color: COLOR.ink, width: OUTLINE });
    const label = new Text({
      text: options.label,
      anchor: { x: 0.5, y: 0 },
      style: {
        fill: CSS.ink,
        fontFamily: GAME_FONTS.cozy,
        fontWeight: '700',
        fontSize: 17,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: width - 48,
      },
    });
    label.position.set(width / 2, 64);
    const percent = new Text({
      text: '0%',
      anchor: { x: 1, y: 0 },
      style: { fill: CSS.muted, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 13 },
    });
    const spinner = new Graphics();
    const bar = new Graphics();
    card.addChild(plate, spinner, label, bar, percent);

    const barY = height - 34;
    const barX = 28;
    const barWidth = width - 56;
    percent.position.set(barX + barWidth, barY - 20);
    card.position.set((this.side - width) / 2, (this.side - height) / 2);

    let elapsed = 0;
    let shown = 0;
    const fade = 260;
    return this.run((deltaMS) => {
      elapsed += deltaMS;
      const inAlpha = Math.min(1, elapsed / fade);
      const outStart = duration + fade + 280;
      const outAlpha = elapsed > outStart ? 1 - Math.min(1, (elapsed - outStart) / fade) : 1;
      const alpha = Math.min(inAlpha, outAlpha);
      dim.clear().rect(0, 0, this.side, this.side).fill({ color: error ? 0x1a0505 : 0x0d0907, alpha: 0.78 * alpha });
      card.alpha = alpha;

      const progress = Math.min(1, Math.max(0, (elapsed - fade) / duration));
      // The error tone sticks and jumps, like something fighting back.
      const target = error ? stutter(progress) : progress;
      shown += (target - shown) * Math.min(1, deltaMS / 90);
      bar.clear();
      bar.rect(barX, barY, barWidth, 10).stroke({ color: COLOR.ink, width: OUTLINE });
      bar.rect(barX + 3, barY + 3, Math.max(2, (barWidth - 6) * shown), 4).fill({ color: error ? ALARM : COLOR.ink });
      percent.text = `${Math.round(shown * 100)}%`;

      const angle = elapsed / 140;
      spinner.clear();
      spinner.circle(width / 2, 34, 13).stroke({ color: LINE, width: 3 });
      spinner
        .moveTo(width / 2 + Math.cos(angle) * 13, 34 + Math.sin(angle) * 13)
        .arc(width / 2, 34, 13, angle, angle + Math.PI * 0.6)
        .stroke({ color: error ? ALARM : TERRACOTTA, width: 3, cap: 'butt' });

      if (elapsed >= outStart + fade) {
        layer.destroy({ children: true });
        return false;
      }
      return true;
    });
  }

  /**
   * Words that appear on the inside of the glass, shaky and uneven, then fade.
   * Resolves once they are gone.
   */
  write(text: string, options: WriteOptions = {}): Promise<void> {
    const hold = options.holdMs ?? 1600;
    const size = Math.round(this.side * (options.size ?? 0.11));
    const words = new Container();
    const letters: Text[] = [];
    const chars = [...text];
    for (const char of chars) {
      const letter = new Text({
        text: char,
        anchor: 0.5,
        style: {
          fill: options.color ?? '#2a0806',
          fontFamily: GAME_FONTS.display,
          fontWeight: '700',
          fontSize: size,
          stroke: { color: '#d9c2b0', width: Math.max(2, size * 0.05), alpha: 0.5 },
          dropShadow: { color: 0x000000, alpha: 0.45, blur: 8, distance: 0 },
        },
      });
      letter.rotation = (Math.random() - 0.5) * 0.24;
      letter.alpha = 0;
      letters.push(letter);
      words.addChild(letter);
    }
    // Real widths, so wide letters like M do not run into their neighbours.
    const gap = size * 0.06;
    const widths = letters.map((letter) => (letter.text.trim() ? letter.width : size * 0.35));
    let x = -(widths.reduce((sum, width) => sum + width, 0) + gap * (letters.length - 1)) / 2;
    letters.forEach((letter, index) => {
      letter.position.set(x + widths[index] / 2, (Math.random() - 0.5) * size * 0.2);
      x += widths[index] + gap;
    });
    const fit = Math.min(1, (this.side * 0.9) / Math.max(1, x * 2));
    words.scale.set(fit);
    words.position.set(this.side / 2, this.side * 0.42);
    this.root.addChild(words);

    const perLetter = 70;
    const writeTime = chars.length * perLetter;
    const fade = 900;
    let elapsed = 0;
    return this.run((deltaMS) => {
      elapsed += deltaMS;
      letters.forEach((letter, index) => {
        const start = index * perLetter;
        const appear = Math.min(1, Math.max(0, (elapsed - start) / 160));
        const gone = elapsed > writeTime + hold ? 1 - Math.min(1, (elapsed - writeTime - hold) / fade) : 1;
        letter.alpha = appear * gone * (0.82 + Math.random() * 0.18);
      });
      if (elapsed >= writeTime + hold + fade) {
        words.destroy({ children: true });
        return false;
      }
      return true;
    });
  }

  /**
   * One plain white line in the middle of the frame, faded in and out. Meant for a black screen.
   * Resolves once it is gone.
   */
  caption(text: string, holdMs = 1800): Promise<void> {
    const line = new Text({
      text,
      anchor: 0.5,
      style: {
        fill: CSS.white,
        fontFamily: GAME_FONTS.cozy,
        fontWeight: '600',
        fontSize: Math.round(this.side * 0.045),
        letterSpacing: 1,
      },
    });
    line.position.set(this.side / 2, this.side / 2);
    line.alpha = 0;
    this.root.addChild(line);
    const fade = 450;
    let elapsed = 0;
    return this.run((deltaMS) => {
      elapsed += deltaMS;
      // Stay above the black, which moves itself to the top when it redraws.
      this.root.addChild(line);
      const fadeIn = Math.min(1, elapsed / fade);
      const fadeOut = 1 - Math.min(1, Math.max(0, elapsed - fade - holdMs) / fade);
      line.alpha = fadeIn * fadeOut;
      if (elapsed >= fade * 2 + holdMs) {
        line.destroy();
        return false;
      }
      return true;
    });
  }

  private run(effect: Effect): Promise<void> {
    return new Promise((resolve) => {
      this.effects.add((deltaMS) => {
        const going = effect(deltaMS);
        if (!going) {
          resolve();
        }
        return going;
      });
    });
  }

  private drawHold(): void {
    if (this.holdFraction === null) {
      return;
    }
    const width = Math.min(240, this.side * 0.3);
    const right = this.side - TIMER_CONFIG.right;
    const top = TIMER_CONFIG.top + TIMER_CONFIG.size + 6;
    const low = this.holdShown < 0.25;
    // A weak grip flickers.
    const flicker = low ? 0.55 + 0.45 * Math.abs(Math.sin(this.holdPulse / 90)) : 1;
    this.holdBar.clear();
    const barY = top;
    this.holdBar.roundRect(right - width, barY, width, 10, 5).fill({ color: 0x000000, alpha: 0.55 });
    this.holdBar
      .roundRect(right - width + 2, barY + 2, Math.max(0, (width - 4) * this.holdShown), 6, 3)
      .fill({ color: low ? COLOR.alarm : COLOR.speaker, alpha: flicker });
  }

  private drawBlack(): void {
    this.black.clear();
    if (this.blackAlpha > 0) {
      this.black.rect(0, 0, this.side, this.side).fill({ color: 0x000000, alpha: this.blackAlpha });
    }
    this.root.addChild(this.black);
  }
}

/** Progress that stalls and slips back before it finishes. */
function stutter(progress: number): number {
  if (progress < 0.35) {
    return progress;
  }
  if (progress < 0.55) {
    return 0.35 + Math.sin(progress * 60) * 0.03;
  }
  if (progress < 0.7) {
    return 0.28 + (progress - 0.55) * 2;
  }
  return Math.min(1, 0.58 + (progress - 0.7) * 1.4);
}
