import { Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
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

/** A card on screen. slot is where it rests, eased toward its place in the stack. */
interface Live {
  pending: Pending;
  card: Container;
  height: number;
  elapsed: number;
  slot: number;
}

/** Iris's guide lines run beside the other notifications, so neither waits for the other. */
type Lane = 'main' | 'guide';

const APP_NAME = 'Focus Together';
const SLIDE_MS = 320;
const DEFAULT_HOLD_MS = 4200;
const WIDTH = 430;
/** Space between two stacked cards. */
const STACK_GAP = 10;
/** Milliseconds for a card to move up once the one above it is gone. */
const RESTACK_MS = 90;

const STYLES = {
  app: { plate: COLOR.paper, line: COLOR.ink, title: CSS.ink, text: CSS.inkSoft, muted: CSS.muted, icon: COLOR.accent },
  iris: { plate: COLOR.night, line: 0x5a1f1a, title: CSS.speaker, text: '#f4ebe1', muted: '#8a6f60', icon: 0x7a1d16 },
} as const;

/**
 * Notification cards that slide down from the top of the frame, centered.
 * Every card rests in the same place; when one is already up, the next one stacks under it
 * and moves up once the first is gone. App notifications queue one after another,
 * and so do Iris's guide lines, but the two can be on screen together.
 * They never take a click, so the scene under them keeps playing.
 */
export class Toast {
  readonly root = new Container({ label: 'toast' });

  private readonly queues: Record<Lane, Pending[]> = { main: [], guide: [] };
  private readonly live: Record<Lane, Live | null> = { main: null, guide: null };
  /** Cards on screen, oldest first: the oldest sits at the top. */
  private readonly order: Live[] = [];
  private side = 1;

  constructor() {
    this.root.eventMode = 'none';
  }

  get isShowing(): boolean {
    return this.order.length > 0;
  }

  show(message: ToastMessage, icon: Texture | null = null): void {
    const from = message.from ?? 'app';
    const guide = message.guide ?? false;
    const lane: Lane = guide ? 'guide' : 'main';
    const pending: Pending = {
      message: {
        from,
        title: message.title ?? (from === 'iris' ? 'Iris' : APP_NAME),
        text: message.text,
        holdMs: message.holdMs ?? DEFAULT_HOLD_MS,
      },
      icon,
      guide,
    };
    // A guide line, or a replacing card, takes the place of the one on screen at once.
    if (message.replace || guide) {
      this.queues[lane].length = 0;
      const current = this.live[lane];
      if (current) {
        this.swap(lane, current, pending);
        return;
      }
    }
    this.queues[lane].push(pending);
    if (!this.live[lane]) {
      this.next(lane);
    }
  }

  /** Drops Iris's guide lines, on screen or waiting. Story notifications stay. */
  clearGuide(): void {
    this.queues.guide.length = 0;
    this.remove('guide');
  }

  clear(): void {
    this.queues.main.length = 0;
    this.queues.guide.length = 0;
    this.remove('main');
    this.remove('guide');
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    for (const lane of ['main', 'guide'] as const) {
      const current = this.live[lane];
      if (current) {
        this.swap(lane, current, current.pending, true);
      }
    }
  }

  update(deltaMS: number): void {
    let slotY = this.side * 0.035;
    for (const current of [...this.order]) {
      current.elapsed += deltaMS;
      const hold = current.pending.message.holdMs;
      const t = current.elapsed;
      let shown: number;
      if (t < SLIDE_MS) {
        shown = ease(t / SLIDE_MS);
      } else if (t < SLIDE_MS + hold) {
        shown = 1;
      } else {
        shown = 1 - ease((t - SLIDE_MS - hold) / SLIDE_MS);
      }
      const isNew = current.slot < 0;
      current.slot = isNew ? slotY : current.slot + (slotY - current.slot) * Math.min(1, deltaMS / RESTACK_MS);
      const height = current.height;
      current.card.y = -height + (height + current.slot) * shown;
      current.card.alpha = Math.min(1, shown * 1.4);
      slotY += height + STACK_GAP;
      if (t >= SLIDE_MS * 2 + hold) {
        const lane: Lane = current.pending.guide ? 'guide' : 'main';
        this.remove(lane);
        this.next(lane);
      }
    }
  }

  private next(lane: Lane): void {
    const pending = this.queues[lane].shift();
    if (!pending) {
      return;
    }
    const card = this.draw(pending);
    const current: Live = { pending, card, height: card.height, elapsed: 0, slot: -1 };
    card.y = -card.height;
    this.live[lane] = current;
    this.order.push(current);
    this.root.addChild(card);
  }

  /** New words in the same place: no slide, the card stays where it is in the stack. */
  private swap(lane: Lane, current: Live, pending: Pending, keepTime = false): void {
    const card = this.draw(pending);
    card.y = current.card.y;
    card.alpha = current.card.alpha;
    const index = this.root.getChildIndex(current.card);
    current.card.destroy({ children: true });
    this.root.addChildAt(card, index);
    current.card = card;
    current.pending = pending;
    current.height = card.height;
    if (!keepTime) {
      current.elapsed = Math.min(current.elapsed, SLIDE_MS);
    }
    this.live[lane] = current;
  }

  private remove(lane: Lane): void {
    const current = this.live[lane];
    if (!current) {
      return;
    }
    this.live[lane] = null;
    const index = this.order.indexOf(current);
    if (index >= 0) {
      this.order.splice(index, 1);
    }
    current.card.destroy({ children: true });
  }

  private draw(pending: Pending): Container {
    const style = STYLES[pending.message.from];
    const scale = Math.min(1, (this.side - 40) / WIDTH);
    const card = new Container();
    const pad = 16;
    const iconSize = 40;
    const textX = pad + iconSize + 14;
    const textWidth = WIDTH - textX - pad;

    const title = new Text({
      text: pending.message.title,
      style: { fill: style.title, fontFamily: GAME_FONTS.cozy, fontWeight: '700', fontSize: 16 },
    });
    const when = new Text({
      text: 'NOW',
      style: { fill: style.muted, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 11, letterSpacing: 1.5 },
    });
    const body = new Text({
      text: pending.message.text,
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
    plate.roundRect(4, 4, WIDTH, height, RADIUS + 1).fill({ color: COLOR.ink, alpha: pending.message.from === 'app' ? 1 : 0.6 });
    plate.roundRect(0, 0, WIDTH, height, RADIUS + 1).fill({ color: style.plate }).stroke({ color: style.line, width: OUTLINE });
    card.addChild(plate);

    const iconY = pad;
    if (pending.icon) {
      const mask = new Graphics().roundRect(pad, iconY, iconSize, iconSize, RADIUS).fill(0xffffff);
      const sprite = new Sprite(pending.icon);
      const fit = Math.max(iconSize / pending.icon.width, iconSize / pending.icon.height);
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
    return card;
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
