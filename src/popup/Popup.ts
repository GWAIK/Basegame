import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';

const INK = '#4a372d';
const CREAM = 0xfffbf7;
const TERRACOTTA = 0xd97757;
const TERRACOTTA_HOT = 0xc86646;
const LINE = 0xe6d6c5;
const SOFT = 0xf6e3d6;
const TERRACOTTA_TEXT = '#c4613f';
const WARNING = 0xc8433a;
const MUTED = '#8a6f60';

/**
 * One card. Only text is needed. eyebrow, points, warning, and footer turn it into
 * the larger card used for instructions, such as the welcome card on the first focus.
 */
export interface PopupMessage {
  /** Small capitals above the title. */
  eyebrow?: string;
  title?: string;
  text: string;
  /** Numbered steps under the text. */
  points?: readonly string[];
  /** Red banner under the steps, in capitals. */
  warning?: string;
  /** Short italic line above the button. */
  footer?: string;
  /** Button label. Defaults to OK. */
  confirm?: string;
}

interface Pending {
  message: PopupMessage;
  resolve: () => void;
}

/**
 * A card over a dimmed frame. show() queues, so several rewards can follow each other.
 */
export class Popup {
  readonly root = new Container({ label: 'popup' });
  onDismiss: (() => void) | null = null;

  private readonly queue: Pending[] = [];
  private current: Pending | null = null;
  private side = 1;
  private hover = false;
  private button: { x: number; y: number; width: number; height: number } | null = null;

  constructor() {
    this.root.visible = false;
    this.root.eventMode = 'none';
  }

  get isOpen(): boolean {
    return this.current !== null;
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    if (this.current) {
      this.draw();
    }
  }

  /** Resolves when this card is dismissed. A card already up waits its turn. */
  show(message: PopupMessage): Promise<void> {
    const text = message.text.trim();
    if (text.length === 0 && !(message.title ?? '').trim() && !message.points?.length) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.queue.push({ message: { ...message, text }, resolve });
      if (!this.current) {
        this.presentNext();
      }
    });
  }

  dismiss(): void {
    const current = this.current;
    if (!current) {
      return;
    }
    this.current = null;
    this.hover = false;
    this.button = null;
    this.onDismiss?.();
    current.resolve();
    this.presentNext();
  }

  hoverAt(x: number, y: number): boolean {
    const next = this.hitsButton(x, y);
    if (next !== this.hover) {
      this.hover = next;
      this.draw();
    }
    return next;
  }

  pointerDown(x: number, y: number): void {
    if (this.hitsButton(x, y)) {
      this.dismiss();
    }
  }

  private presentNext(): void {
    const next = this.queue.shift() ?? null;
    this.current = next;
    this.hover = false;
    this.button = null;
    if (!next) {
      this.root.visible = false;
      this.root.removeChildren().forEach((child) => child.destroy({ children: true }));
      return;
    }
    this.root.visible = true;
    this.draw();
  }

  private hitsButton(x: number, y: number): boolean {
    const button = this.button;
    if (!button) {
      return false;
    }
    return x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height;
  }

  private draw(): void {
    const pending = this.current;
    if (!pending) {
      return;
    }
    this.root.removeChildren().forEach((child) => child.destroy({ children: true }));
    const message = pending.message;
    const rich = Boolean(message.title || message.eyebrow || message.points?.length || message.warning || message.footer);

    const dim = new Graphics();
    dim.rect(0, 0, this.side, this.side).fill({ color: 0x000000, alpha: rich ? 0.55 : 0.45 });
    this.root.addChild(dim);

    // The large card keeps one layout and scales down on a small frame, so its lines never rewrap.
    const cardWidth = rich ? 540 : Math.min(440, Math.max(240, this.side - 80));
    const pad = rich ? 40 : 28;
    const textWidth = cardWidth - pad * 2;
    const center = this.side / 2;
    const content = new Container();
    let cursor = 0;
    const place = (item: Container, height: number, after: number) => {
      item.y += cursor;
      content.addChild(item);
      cursor += height + after;
    };

    if (message.eyebrow?.trim()) {
      const eyebrow = new Text({
        text: message.eyebrow.trim().toUpperCase(),
        anchor: { x: 0.5, y: 0 },
        style: { fill: TERRACOTTA_TEXT, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 13, letterSpacing: 3 },
      });
      eyebrow.x = center;
      place(eyebrow, eyebrow.height, 10);
    }
    const title = message.title?.trim() ?? '';
    if (title.length > 0) {
      const titleText = this.label(title, rich ? 38 : 28, GAME_FONTS.display, '700', textWidth);
      titleText.x = center;
      place(titleText, titleText.height, rich ? 6 : 14);
      if (rich) {
        const rule = new Graphics();
        rule.roundRect(center - 28, 8, 56, 4, 2).fill({ color: TERRACOTTA });
        place(rule, 12, 18);
      }
    }
    if (message.text) {
      const body = this.label(message.text, rich ? 20 : 22, GAME_FONTS.cozy, '600', textWidth);
      body.x = center;
      place(body, body.height, rich ? 22 : 22);
    }

    const points = message.points ?? [];
    if (points.length > 0) {
      const list = new Container();
      const badge = 30;
      const rowGap = 14;
      const listX = center - textWidth / 2;
      let rowY = 0;
      points.forEach((point, index) => {
        const circle = new Graphics();
        circle.circle(listX + badge / 2, rowY + badge / 2, badge / 2).fill({ color: SOFT });
        const number = new Text({
          text: String(index + 1),
          anchor: 0.5,
          style: { fill: TERRACOTTA_TEXT, fontFamily: GAME_FONTS.display, fontWeight: '700', fontSize: 16 },
        });
        number.position.set(listX + badge / 2, rowY + badge / 2);
        const line = new Text({
          text: point,
          style: {
            fill: INK,
            fontFamily: GAME_FONTS.cozy,
            fontWeight: '600',
            fontSize: 18,
            wordWrap: true,
            wordWrapWidth: textWidth - badge - 16,
            lineHeight: 24,
          },
        });
        line.position.set(listX + badge + 16, rowY + Math.max(0, (badge - Math.min(line.height, 24)) / 2));
        list.addChild(circle, number, line);
        rowY += Math.max(badge, line.height + (badge - 24) / 2) + rowGap;
      });
      place(list, rowY - rowGap, 24);
    }

    if (message.warning?.trim()) {
      const banner = new Container();
      const caption = new Text({
        text: message.warning.trim().toUpperCase(),
        anchor: 0.5,
        style: {
          fill: '#fffaf5',
          fontFamily: GAME_FONTS.display,
          fontWeight: '700',
          fontSize: 26,
          letterSpacing: 2,
          align: 'center',
          wordWrap: true,
          wordWrapWidth: textWidth - 32,
        },
      });
      const bannerHeight = caption.height + 28;
      const plate = new Graphics();
      plate.roundRect(center - textWidth / 2, 0, textWidth, bannerHeight, 16).fill({ color: WARNING });
      plate.roundRect(center - textWidth / 2 + 5, 5, textWidth - 10, bannerHeight - 10, 12)
        .stroke({ color: 0xffffff, alpha: 0.35, width: 2 });
      caption.position.set(center, bannerHeight / 2);
      banner.addChild(plate, caption);
      place(banner, bannerHeight, message.footer ? 16 : 24);
    }

    if (message.footer?.trim()) {
      const footer = new Text({
        text: message.footer.trim(),
        anchor: { x: 0.5, y: 0 },
        style: { fill: MUTED, fontFamily: GAME_FONTS.cozy, fontWeight: '700', fontSize: 18, fontStyle: 'italic' },
      });
      footer.x = center;
      place(footer, footer.height, 22);
    }

    const buttonWidth = rich ? 220 : 148;
    const buttonHeight = rich ? 54 : 48;
    const buttonOffset = cursor;
    cursor += buttonHeight;

    const padTop = rich ? 36 : 32;
    const padBottom = rich ? 34 : 28;
    const cardHeight = padTop + cursor + padBottom;
    const cardX = (this.side - cardWidth) / 2;
    const cardY = (this.side - cardHeight) / 2;
    // A tall card on a small frame shrinks around the middle instead of running off it.
    const scale = Math.min(1, (this.side - 32) / cardHeight, (this.side - 32) / cardWidth);
    const group = new Container();
    group.pivot.set(center, this.side / 2);
    group.position.set(center, this.side / 2);
    group.scale.set(scale);
    this.root.addChild(group);

    const card = new Graphics();
    if (rich) {
      card.roundRect(cardX, cardY + 8, cardWidth, cardHeight, 30).fill({ color: 0x000000, alpha: 0.18 });
    }
    card.roundRect(cardX, cardY, cardWidth, cardHeight, 30).fill({ color: CREAM }).stroke({ color: LINE, width: 2 });
    group.addChild(card);
    content.y = cardY + padTop;
    group.addChild(content);

    const buttonX = center - buttonWidth / 2;
    const buttonY = cardY + padTop + buttonOffset;
    const button = new Graphics();
    button.roundRect(buttonX, buttonY, buttonWidth, buttonHeight, buttonHeight / 2).fill({
      color: this.hover ? TERRACOTTA_HOT : TERRACOTTA,
    });
    const caption = new Text({
      text: message.confirm?.trim() || 'OK',
      anchor: 0.5,
      style: {
        fill: '#fffaf5',
        fontFamily: GAME_FONTS.cozy,
        fontWeight: '700',
        fontSize: rich ? 21 : 20,
      },
    });
    caption.position.set(center, buttonY + buttonHeight / 2);
    group.addChild(button, caption);
    const middle = this.side / 2;
    this.button = {
      x: center + (buttonX - center) * scale,
      y: middle + (buttonY - middle) * scale,
      width: buttonWidth * scale,
      height: buttonHeight * scale,
    };
  }

  private label(text: string, size: number, family: string, weight: '600' | '700', width: number): Text {
    const label = new Text({
      text,
      style: {
        fill: INK,
        fontFamily: family,
        fontWeight: weight,
        fontSize: size,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: width,
      },
    });
    label.anchor.set(0.5, 0);
    return label;
  }
}
