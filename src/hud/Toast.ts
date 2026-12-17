import { Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { TIMER_CONFIG } from '../timer/TimerConfig';
import { COLOR, CSS, OUTLINE, RADIUS } from '../theme/palette';

/**
 * Who a notification comes from.
 * app is the cheerful system voice. iris is her, writing where she should not be able to.
 */
export type ToastSender = 'app' | 'iris';

export interface ToastMessage {
  from?: ToastSender;
  /** Bold first line. Defaults to the app name, or "Iris". */
  title?: string;
  text: string;
  /** Milliseconds on screen once it has slid in. */
  holdMs?: number;
  /** Swaps out the card on screen and drops the queue, for a counter that updates on each tap. */
  replace?: boolean;
  /**
   * A guide line from Iris (ctx.say): a newer one takes the place of the one on screen,
   * and clearGuide() drops them when a dialogue or a new level starts. Other cards are left alone.
   */
  guide?: boolean;
}

interface Pending {
  message: Required<Pick<ToastMessage, 'from' | 'title' | 'text' | 'holdMs'>>;
  icon: Texture | null;
  guide: boolean;
}

const APP_NAME = 'Focus Together';
const SLIDE_MS = 320;
const DEFAULT_HOLD_MS = 4200;
const WIDTH = 430;

const STYLES = {
  app: { plate: COLOR.paper, line: COLOR.ink, title: CSS.ink, text: CSS.inkSoft, muted: CSS.muted, icon: COLOR.accent },
  iris: { plate: COLOR.night, line: 0x5a1f1a, title: CSS.speaker, text: '#f4ebe1', muted: '#8a6f60', icon: 0x7a1d16 },
} as const;

/**
 * Notification cards that slide down from the top of the frame, one after another.
 * They never take a click, so the scene under them keeps playing.
 */
export class Toast {
  readonly root = new Container({ label: 'toast' });

  private readonly queue: Pending[] = [];
  private current: Pending | null = null;
  private card: Container | null = null;
  private elapsed = 0;
  private side = 1;

  constructor() {
    this.root.eventMode = 'none';
  }

  get isShowing(): boolean {
    return this.current !== null;
  }

  show(message: ToastMessage, icon: Texture | null = null): void {
    const from = message.from ?? 'app';
    const guide = message.guide ?? false;
    if (message.replace) {
      this.queue.length = 0;
    } else if (guide) {
      // Only the newest guide line matters: drop the waiting ones.
      for (let i = this.queue.length - 1; i >= 0; i -= 1) {
        if (this.queue[i].guide) {
          this.queue.splice(i, 1);
        }
      }
    }
    this.queue.push({
      message: {
        from,
        title: message.title ?? (from === 'iris' ? 'Iris' : APP_NAME),
        text: message.text,
        holdMs: message.holdMs ?? DEFAULT_HOLD_MS,
      },
      icon,
      guide,
    });
    if (!this.current) {
      this.next();
    } else if (message.replace || (guide && this.current.guide)) {
      // Skip the slide-in: the new text takes the place of the old one at once.
      this.next();
      this.elapsed = SLIDE_MS;
      this.update(0);
    }
  }

  /** Drops Iris's guide lines, on screen or waiting. Story notifications stay. */
  clearGuide(): void {
    for (let i = this.queue.length - 1; i >= 0; i -= 1) {
      if (this.queue[i].guide) {
        this.queue.splice(i, 1);
      }
    }
    if (this.current?.guide) {
      this.next();
    }
  }

  clear(): void {
    this.queue.length = 0;
    this.current = null;
    this.dropCard();
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    if (this.current) {
      this.draw();
    }
  }

  update(deltaMS: number): void {
    const current = this.current;
    if (!current || !this.card) {
      return;
    }
    this.elapsed += deltaMS;
    const total = SLIDE_MS * 2 + current.message.holdMs;
    const t = this.elapsed;
    let shown: number;
    if (t < SLIDE_MS) {
      shown = ease(t / SLIDE_MS);
    } else if (t < SLIDE_MS + current.message.holdMs) {
      shown = 1;
    } else {
      shown = 1 - ease((t - SLIDE_MS - current.message.holdMs) / SLIDE_MS);
    }
    const height = this.card.height;
    this.card.y = -height + (height + restY()) * shown;
    this.card.alpha = Math.min(1, shown * 1.4);
    if (t >= total) {
      this.next();
    }
  }

  private next(): void {
    this.current = this.queue.shift() ?? null;
    this.elapsed = 0;
    this.dropCard();
    if (this.current) {
      this.draw();
    }
  }

  private dropCard(): void {
    this.card?.destroy({ children: true });
    this.card = null;
  }

  private draw(): void {
    const current = this.current;
    if (!current) {
      return;
    }
    const keepY = this.card?.y;
    this.dropCard();
    const style = STYLES[current.message.from];
    const scale = Math.min(1, (this.side - 40) / WIDTH);
    const card = new Container();
    const pad = 16;
    const iconSize = 40;
    const textX = pad + iconSize + 14;
    const textWidth = WIDTH - textX - pad;

    const title = new Text({
      text: current.message.title,
      style: { fill: style.title, fontFamily: GAME_FONTS.cozy, fontWeight: '700', fontSize: 16 },
    });
    const when = new Text({
      text: 'NOW',
      style: { fill: style.muted, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 11, letterSpacing: 1.5 },
    });
    const body = new Text({
      text: current.message.text,
      style: {
        fill: style.text,
        fontFamily: GAME_FONTS.cozy,
        fontWeight: '500',
        fontSize: 15,
        wordWrap: true,
        wordWrapWidth: textWidth,
        lineHeight: 20,
      },
    });
    title.position.set(textX, pad - 2);
    when.anchor.set(1, 0);
    when.position.set(WIDTH - pad, pad);
    body.position.set(textX, pad + 21);
    const height = Math.max(iconSize + pad * 2, body.y + body.height + pad);

    const plate = new Graphics();
    // Printed like the rest of the app: hard shadow, outline, small corners.
    plate.roundRect(4, 4, WIDTH, height, RADIUS + 1).fill({ color: COLOR.ink, alpha: current.message.from === 'app' ? 1 : 0.6 });
    plate.roundRect(0, 0, WIDTH, height, RADIUS + 1).fill({ color: style.plate }).stroke({ color: style.line, width: OUTLINE });
    card.addChild(plate);

    const iconY = pad;
    if (current.icon) {
      const mask = new Graphics().roundRect(pad, iconY, iconSize, iconSize, RADIUS).fill(0xffffff);
      const sprite = new Sprite(current.icon);
      const fit = Math.max(iconSize / current.icon.width, iconSize / current.icon.height);
      sprite.scale.set(fit);
      sprite.anchor.set(0.5);
      sprite.position.set(pad + iconSize / 2, iconY + iconSize / 2);
      sprite.mask = mask;
      card.addChild(sprite, mask);
    } else {
      card.addChild(appIcon(pad, iconY, iconSize, style.icon));
    }
    card.addChild(title, when, body);

    card.scale.set(scale);
    card.x = (this.side - WIDTH * scale) / 2;
    card.y = keepY ?? -height;
    this.card = card;
    this.root.addChild(card);
  }
}

/** The app's mark: a rounded square with a small clock face. */
function appIcon(x: number, y: number, size: number, color: number): Graphics {
  const icon = new Graphics();
  icon.roundRect(x, y, size, size, RADIUS).fill({ color });
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size * 0.27;
  icon.circle(cx, cy, r).stroke({ color: COLOR.paper, width: 2.5 });
  icon
    .moveTo(cx, cy - r * 0.62)
    .lineTo(cx, cy)
    .lineTo(cx + r * 0.5, cy + r * 0.3)
    .stroke({ color: COLOR.paper, width: 2.5, cap: 'square', join: 'miter' });
  return icon;
}

function ease(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return 1 - (1 - t) * (1 - t) * (1 - t);
}

/**
 * Where a card rests: centered, just under the clock and Iris's grip bar,
 * so it never hides the clock she keeps pointing at.
 */
function restY(): number {
  return TIMER_CONFIG.top + TIMER_CONFIG.size + 30;
}
