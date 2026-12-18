import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { COLOR, CSS, drawActionButton, drawCard, OUTLINE, RADIUS, SHADOW } from '../theme/palette';

const INK = CSS.ink;
const ACCENT = COLOR.accent;
const ACCENT_TEXT = CSS.accent;
const WARNING = COLOR.danger;
const MUTED = CSS.muted;
const ALARM_RED = 0xd0021b;
const ALARM_RED_CSS = '#d0021b';

/**
 * One card. Only text is needed. eyebrow, points, warning, and footer turn it into
 * the larger card used for instructions, such as the welcome card on the first focus.
 */
export interface PopupMessage {
  /** Small capitals above the title. */
  eyebrow?: string;
  title?: string;
  /** A big bold gain under the title, with a coin, such as "+10 coins". */
  reward?: string;
  text: string;
  /** No card: the text alone, huge, glitching on black. A click anywhere closes it. */
  glitch?: boolean;
  /** "error": plays the error sound instead of the popup sound. glitch and alarm cards always do. */
  tone?: 'error';
  /** A solid red alert card, white type: the app getting angry. Uses title, text and confirm. */
  alarm?: boolean;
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
  /** Runs as each card appears, so the game can play its sound. */
  onPresent: ((message: PopupMessage) => void) | null = null;

  private readonly queue: Pending[] = [];
  private current: Pending | null = null;
  private side = 1;
  private hover = false;
  private button: { x: number; y: number; width: number; height: number } | null = null;
  /** Glitch mode: the words, then their red and cyan ghosts. */
  private glitchTexts: Text[] = [];
  private glitchBase = { x: 0, y: 0 };
  private glitchBurst = 0;
  private glitchWait = 500;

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
    if (this.current?.message.glitch || this.hitsButton(x, y)) {
      this.dismiss();
    }
  }

  /** Glitch mode only: a constant tremor, and every second or so a burst that tears the letters. */
  update(deltaMS: number): void {
    const [main, red, cyan] = this.glitchTexts;
    const source = this.current?.message.glitch ? this.current.message.text : null;
    if (!main || !red || !cyan || !source || main.destroyed) {
      return;
    }
    const { x, y } = this.glitchBase;
    const size = main.style.fontSize as number;
    if (this.glitchBurst > 0) {
      this.glitchBurst -= deltaMS;
      const text = tear(source);
      for (const piece of this.glitchTexts) {
        piece.text = text;
      }
      const jolt = () => (Math.random() - 0.5) * size * 0.25;
      main.position.set(x + jolt() * 0.4, y + jolt() * 0.15);
      red.position.set(x + jolt() - size * 0.05, y + jolt() * 0.3);
      cyan.position.set(x + jolt() + size * 0.05, y + jolt() * 0.3);
      if (this.glitchBurst <= 0) {
        this.glitchWait = 500 + Math.random() * 1200;
        for (const piece of this.glitchTexts) {
          piece.text = source;
        }
      }
      return;
    }
    this.glitchWait -= deltaMS;
    if (this.glitchWait <= 0) {
      this.glitchBurst = 90 + Math.random() * 260;
    }
    const tremor = () => (Math.random() - 0.5) * size * 0.03;
    main.position.set(x, y);
    red.position.set(x - size * 0.025 + tremor(), y + tremor());
    cyan.position.set(x + size * 0.025 + tremor(), y + tremor());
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
    this.onPresent?.(next.message);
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
    this.glitchTexts = [];
    const message = pending.message;
    if (message.glitch) {
      this.drawGlitch(message.text);
      return;
    }
    if (message.alarm) {
      this.drawAlarm(message);
      return;
    }
    const rich = Boolean(message.title || message.reward || message.eyebrow || message.points?.length || message.warning || message.footer);

    const dim = new Graphics();
    dim.rect(0, 0, this.side, this.side).fill({ color: COLOR.night, alpha: 0.6 });
    this.root.addChild(dim);

    // A printed sheet: everything sits on a left margin, like a page of a planner.
    // The card keeps one layout and scales down on a small frame, so its lines never rewrap.
    const cardWidth = rich ? 520 : Math.min(420, Math.max(240, this.side - 80));
    const pad = rich ? 36 : 28;
    const textWidth = cardWidth - pad * 2;
    const center = this.side / 2;
    const left = center - cardWidth / 2 + pad;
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
        style: { fill: ACCENT_TEXT, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 13, letterSpacing: 2.5 },
      });
      eyebrow.x = left;
      place(eyebrow, eyebrow.height, 8);
    }
    const title = message.title?.trim() ?? '';
    if (title.length > 0) {
      const titleText = this.label(title, rich ? 36 : 28, GAME_FONTS.display, '700', textWidth);
      titleText.x = left;
      place(titleText, titleText.height, 12);
      // Ledger rule: a full ink line with a thin red one under it.
      const rule = new Graphics();
      rule.rect(left, 0, textWidth, OUTLINE).fill({ color: COLOR.ink });
      rule.rect(left, 5, textWidth, 1).fill({ color: ACCENT });
      place(rule, 6, 18);
    }
    if (message.reward?.trim()) {
      const reward = this.reward(message.reward.trim(), left);
      place(reward, reward.height, 18);
    }
    if (message.text) {
      const body = this.label(message.text, rich ? 18 : 20, GAME_FONTS.cozy, '500', textWidth);
      body.style.lineHeight = rich ? 26 : 28;
      body.x = left;
      place(body, body.height, 22);
    }

    const points = message.points ?? [];
    if (points.length > 0) {
      const list = new Container();
      const rowGap = 12;
      let rowY = 0;
      points.forEach((point, index) => {
        const number = new Text({
          text: String(index + 1).padStart(2, '0'),
          style: { fill: ACCENT_TEXT, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 15 },
        });
        number.position.set(left, rowY + 2);
        const line = new Text({
          text: point,
          style: {
            fill: INK,
            fontFamily: GAME_FONTS.cozy,
            fontWeight: '500',
            fontSize: 17,
            wordWrap: true,
            wordWrapWidth: textWidth - 40,
            lineHeight: 24,
          },
        });
        line.position.set(left + 40, rowY);
        list.addChild(number, line);
        rowY += line.height + rowGap;
      });
      place(list, rowY - rowGap, 22);
    }

    if (message.warning?.trim()) {
      // A rubber stamp: red ink, double frame, a little crooked.
      const caption = new Text({
        text: message.warning.trim().toUpperCase(),
        anchor: 0.5,
        style: {
          fill: CSS.accent,
          fontFamily: GAME_FONTS.mono,
          fontWeight: '600',
          fontSize: 22,
          letterSpacing: 3,
          align: 'center',
          wordWrap: true,
          wordWrapWidth: textWidth - 48,
        },
      });
      const stampWidth = Math.min(textWidth, caption.width + 48);
      const stampHeight = caption.height + 24;
      const stamp = new Container();
      const frame = new Graphics();
      frame.rect(-stampWidth / 2, -stampHeight / 2, stampWidth, stampHeight).stroke({ color: WARNING, width: 3 });
      frame.rect(-stampWidth / 2 + 5, -stampHeight / 2 + 5, stampWidth - 10, stampHeight - 10).stroke({ color: WARNING, width: 1 });
      stamp.addChild(frame, caption);
      stamp.rotation = -0.035;
      stamp.position.set(left + stampWidth / 2 + 4, stampHeight / 2);
      const holder = new Container();
      holder.addChild(stamp);
      place(holder, stampHeight, message.footer ? 14 : 24);
    }

    if (message.footer?.trim()) {
      const footer = new Text({
        text: message.footer.trim(),
        style: {
          fill: MUTED,
          fontFamily: GAME_FONTS.display,
          fontWeight: '600',
          fontStyle: 'italic',
          fontSize: 18,
          wordWrap: true,
          wordWrapWidth: textWidth,
        },
      });
      footer.x = left;
      place(footer, footer.height, 22);
    }

    const buttonWidth = rich ? 200 : 140;
    const buttonHeight = rich ? 50 : 46;
    const buttonOffset = cursor;
    cursor += buttonHeight + SHADOW;

    const padTop = rich ? 32 : 28;
    const padBottom = rich ? 30 : 26;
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
    drawCard(card, cardX, cardY, cardWidth, cardHeight, rich ? 8 : 6);
    // Red margin line, as on ruled paper.
    card.rect(cardX + pad - 14, cardY + OUTLINE, 1, cardHeight - OUTLINE * 2).fill({ color: ACCENT, alpha: 0.45 });
    group.addChild(card);
    content.y = cardY + padTop;
    group.addChild(content);

    // The button sits bottom right, where a form's main action goes.
    const buttonX = cardX + cardWidth - pad - buttonWidth;
    const buttonY = cardY + padTop + buttonOffset;
    const button = new Graphics();
    drawActionButton(button, buttonX, buttonY, buttonWidth, buttonHeight, RADIUS, this.hover);
    const caption = new Text({
      text: message.confirm?.trim() || 'OK',
      anchor: 0.5,
      style: {
        fill: CSS.ink,
        fontFamily: GAME_FONTS.cozy,
        fontWeight: '700',
        fontSize: rich ? 19 : 18,
      },
    });
    const sink = this.hover ? SHADOW - 1 : 0;
    caption.position.set(buttonX + buttonWidth / 2 + sink, buttonY + buttonHeight / 2 + sink);
    group.addChild(button, caption);
    const middle = this.side / 2;
    this.button = {
      x: center + (buttonX - center) * scale,
      y: middle + (buttonY - middle) * scale,
      width: (buttonWidth + SHADOW) * scale,
      height: (buttonHeight + SHADOW) * scale,
    };
  }

  /**
   * A red slab instead of the paper sheet: warning sign, big white title, white text,
   * and a white button with red type. Nothing moves.
   */
  private drawAlarm(message: PopupMessage): void {
    const dim = new Graphics();
    dim.rect(0, 0, this.side, this.side).fill({ color: 0x1a0000, alpha: 0.82 });
    this.root.addChild(dim);

    const cardWidth = 560;
    const pad = 40;
    const textWidth = cardWidth - pad * 2;
    const center = this.side / 2;
    const left = center - cardWidth / 2 + pad;
    const content = new Container();
    let cursor = 0;

    // Warning sign: a white triangle with a red bang.
    const sign = new Graphics();
    const signSize = 54;
    sign.poly([left + signSize / 2, 0, left + signSize, signSize * 0.88, left, signSize * 0.88]).fill({ color: 0xffffff });
    const bang = new Text({
      text: '!',
      anchor: { x: 0.5, y: 0.5 },
      style: { fill: ALARM_RED_CSS, fontFamily: GAME_FONTS.display, fontWeight: '700', fontSize: 34 },
    });
    bang.position.set(left + signSize / 2, signSize * 0.56);
    content.addChild(sign, bang);
    cursor += signSize + 22;

    const title = message.title?.trim() ?? '';
    if (title.length > 0) {
      const titleText = new Text({
        text: title,
        style: {
          fill: '#ffffff',
          fontFamily: GAME_FONTS.display,
          fontWeight: '700',
          fontSize: 44,
          lineHeight: 50,
          wordWrap: true,
          wordWrapWidth: textWidth,
        },
      });
      titleText.position.set(left, cursor);
      content.addChild(titleText);
      cursor += titleText.height + 18;
      const rule = new Graphics();
      rule.rect(left, cursor, textWidth, 3).fill({ color: 0xffffff });
      content.addChild(rule);
      cursor += 3 + 20;
    }
    if (message.text) {
      const body = new Text({
        text: message.text,
        style: {
          fill: '#ffe9e6',
          fontFamily: GAME_FONTS.cozy,
          fontWeight: '600',
          fontSize: 21,
          lineHeight: 30,
          wordWrap: true,
          wordWrapWidth: textWidth,
        },
      });
      body.position.set(left, cursor);
      content.addChild(body);
      cursor += body.height + 30;
    }

    const buttonWidth = 200;
    const buttonHeight = 52;
    const buttonOffset = cursor;
    cursor += buttonHeight + SHADOW;

    const padTop = 40;
    const padBottom = 36;
    const cardHeight = padTop + cursor + padBottom;
    const cardX = (this.side - cardWidth) / 2;
    const cardY = (this.side - cardHeight) / 2;
    const scale = Math.min(1, (this.side - 32) / cardHeight, (this.side - 32) / cardWidth);
    const group = new Container();
    group.pivot.set(center, this.side / 2);
    group.position.set(center, this.side / 2);
    group.scale.set(scale);
    this.root.addChild(group);

    const card = new Graphics();
    card.roundRect(cardX + 8, cardY + 8, cardWidth, cardHeight, RADIUS + 1).fill({ color: COLOR.ink });
    card
      .roundRect(cardX, cardY, cardWidth, cardHeight, RADIUS + 1)
      .fill({ color: ALARM_RED })
      .stroke({ color: COLOR.ink, width: OUTLINE + 1 });
    group.addChild(card);
    content.y = cardY + padTop;
    group.addChild(content);

    const buttonX = cardX + cardWidth - pad - buttonWidth;
    const buttonY = cardY + padTop + buttonOffset;
    const sink = this.hover ? SHADOW - 1 : 0;
    const button = new Graphics();
    button.roundRect(buttonX + SHADOW, buttonY + SHADOW, buttonWidth, buttonHeight, RADIUS).fill({ color: COLOR.ink });
    button
      .roundRect(buttonX + sink, buttonY + sink, buttonWidth, buttonHeight, RADIUS)
      .fill({ color: this.hover ? 0xffe0dc : 0xffffff })
      .stroke({ color: COLOR.ink, width: OUTLINE });
    const caption = new Text({
      text: message.confirm?.trim() || 'OK',
      anchor: 0.5,
      style: { fill: ALARM_RED_CSS, fontFamily: GAME_FONTS.cozy, fontWeight: '700', fontSize: 20 },
    });
    caption.position.set(buttonX + buttonWidth / 2 + sink, buttonY + buttonHeight / 2 + sink);
    group.addChild(button, caption);
    const middle = this.side / 2;
    this.button = {
      x: center + (buttonX - center) * scale,
      y: middle + (buttonY - middle) * scale,
      width: (buttonWidth + SHADOW) * scale,
      height: (buttonHeight + SHADOW) * scale,
    };
  }

  /** Huge words on black, a red and a cyan ghost behind them. No button: a click anywhere closes it. */
  private drawGlitch(text: string): void {
    const dim = new Graphics();
    dim.rect(0, 0, this.side, this.side).fill({ color: COLOR.night, alpha: 0.9 });
    this.root.addChild(dim);
    const size = Math.round(this.side * 0.11);
    const make = (fill: string, alpha: number) =>
      new Text({
        text,
        anchor: 0.5,
        alpha,
        style: {
          fill,
          fontFamily: GAME_FONTS.mono,
          fontWeight: '600',
          fontSize: size,
          letterSpacing: size * 0.04,
          align: 'center',
          wordWrap: true,
          wordWrapWidth: this.side * 0.86,
          lineHeight: size * 1.1,
        },
      });
    const red = make('#ff1744', 0.8);
    const cyan = make('#00c8ff', 0.8);
    const main = make(CSS.onDark, 1);
    this.glitchBase = { x: this.side / 2, y: this.side / 2 };
    for (const piece of [red, cyan, main]) {
      piece.position.set(this.glitchBase.x, this.glitchBase.y);
    }
    this.root.addChild(red, cyan, main);
    this.glitchTexts = [main, red, cyan];
    this.glitchWait = 300;
    this.glitchBurst = 0;
  }

  /** A gain, such as "+10 coins": big typewriter number in red pen, then the word. Not a button. */
  private reward(text: string, left: number): Container {
    const match = text.match(/^(\S+)\s+(.+)$/);
    const amount = new Text({
      text: match ? match[1] : text,
      style: { fill: ACCENT_TEXT, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 44 },
    });
    const holder = new Container();
    amount.position.set(left, 0);
    holder.addChild(amount);
    if (match) {
      const word = new Text({
        text: match[2],
        style: { fill: INK, fontFamily: GAME_FONTS.display, fontWeight: '600', fontStyle: 'italic', fontSize: 24 },
      });
      word.position.set(left + amount.width + 12, amount.height - word.height - 6);
      holder.addChild(word);
    }
    return holder;
  }

  private label(text: string, size: number, family: string, weight: '500' | '600' | '700', width: number): Text {
    const label = new Text({
      text,
      style: {
        fill: INK,
        fontFamily: family,
        fontWeight: weight,
        fontSize: size,
        wordWrap: true,
        wordWrapWidth: width,
      },
    });
    return label;
  }
}

const TEAR_NOISE = '#%&/\\_*01░▒▓█';

/** Swaps a few letters for noise, for one frame of a glitch burst. */
function tear(text: string): string {
  return [...text]
    .map((letter) => (letter !== ' ' && Math.random() < 0.22 ? TEAR_NOISE[Math.floor(Math.random() * TEAR_NOISE.length)] : letter))
    .join('');
}
