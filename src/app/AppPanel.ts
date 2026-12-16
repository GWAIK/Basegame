import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { COLOR, CSS, drawActionButton, drawActionOutline, drawCard, drawDangerButton, OUTLINE, RADIUS, SHADOW } from '../theme/palette';

/** How a value reads: plain, faded, wrong, or fine. */
export type AppTone = 'normal' | 'muted' | 'alert' | 'good';

/** One line of a page. */
export type AppRow =
  | { kind: 'section'; text: string }
  /** clue: a highlighter stroke behind the value, for what the player needs to remember. */
  | { kind: 'info'; label: string; value: string; tone?: AppTone; clue?: boolean }
  | { kind: 'link'; label: string; value?: string; to: string; tone?: AppTone }
  | { kind: 'log'; time: string; text: string; tone?: AppTone; clue?: boolean }
  /** With an action the note can be tapped, and reports that action. */
  | { kind: 'note'; text: string; tone?: AppTone; action?: string }
  | { kind: 'button'; label: string; action: string; danger?: boolean };

/** A page is either rows, or a PIN pad that opens another page. */
export interface AppPage {
  title: string;
  rows?: readonly AppRow[];
  pin?: { code: string; hint: string; to: string };
}

export interface AppDoc {
  start: string;
  pages: Readonly<Record<string, AppPage>>;
}

/**
 * What the panel reports to whoever opened it:
 * "page:<id>" when a page opens, "pin:<id>:ok" or "pin:<id>:wrong" on a PIN,
 * and a button's own action.
 */
export type AppActionHandler = (action: string) => void;

interface Hit {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Everything is laid out for a 720 px frame and scaled to the real one. */
const BASE = 720;
const INK = CSS.ink;
const SOFT_INK = CSS.inkSoft;
const MUTED = CSS.muted;
const ALERT = CSS.danger;
const GOOD = CSS.good;
const LINE = COLOR.line;
const PIN_LENGTH = 4;

/**
 * A settings app drawn over the scene: pages of rows, a back arrow, scrolling, and PIN pads.
 * A level script fills it with an AppDoc and listens to what the player opens.
 * It looks like the menu and the shop on purpose, so it reads as the same app.
 */
export class AppPanel {
  readonly root = new Container({ label: 'app-panel' });

  private doc: AppDoc | null = null;
  private onAction: AppActionHandler | null = null;
  private done: (() => void) | null = null;
  private stack: string[] = [];
  private side = 1;
  private scale = 1;
  private hover: string | null = null;
  private scroll = 0;
  private maxScroll = 0;
  private listTop = 0;
  private listHeight = 0;
  private readonly hits: Hit[] = [];
  private pin = '';
  private pinMessage = '';
  private shake = 0;

  constructor() {
    this.root.visible = false;
    this.root.eventMode = 'none';
  }

  get isOpen(): boolean {
    return this.doc !== null;
  }

  get page(): string | null {
    return this.stack[this.stack.length - 1] ?? null;
  }

  /** Resolves when the player closes the app, or close() is called. */
  open(doc: AppDoc, onAction: AppActionHandler | null = null): Promise<void> {
    this.finish();
    this.doc = doc;
    this.onAction = onAction;
    this.stack = [];
    this.root.visible = true;
    this.goPage(doc.start);
    return new Promise((resolve) => {
      this.done = resolve;
    });
  }

  /** Swaps the pages while open, keeping the current page and scroll when it still exists. */
  update(doc: AppDoc): void {
    if (!this.doc) {
      return;
    }
    this.doc = doc;
    this.stack = this.stack.filter((id) => id in doc.pages);
    if (this.stack.length === 0) {
      this.stack.push(doc.start);
    }
    this.draw();
  }

  /** Opens a page as if the player had tapped its link. */
  goPage(id: string): void {
    if (!this.doc?.pages[id]) {
      return;
    }
    this.stack.push(id);
    this.scroll = 0;
    this.pin = '';
    this.pinMessage = '';
    this.hover = null;
    this.draw();
    this.onAction?.(`page:${id}`);
  }

  back(): void {
    if (this.stack.length <= 1) {
      this.close();
      return;
    }
    this.stack.pop();
    this.scroll = 0;
    this.pin = '';
    this.pinMessage = '';
    this.draw();
    const page = this.page;
    if (page) {
      this.onAction?.(`page:${page}`);
    }
  }

  close(): void {
    if (!this.doc) {
      return;
    }
    this.doc = null;
    this.stack = [];
    this.hits.length = 0;
    this.root.visible = false;
    this.root.removeChildren().forEach((child) => child.destroy({ children: true }));
    this.finish();
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    this.scale = Math.min(1, this.side / BASE);
    if (this.doc) {
      this.draw();
    }
  }

  tick(deltaMS: number): void {
    if (this.shake <= 0 || !this.doc) {
      return;
    }
    this.shake = Math.max(0, this.shake - deltaMS);
    this.draw();
  }

  hoverAt(x: number, y: number): boolean {
    const hit = this.hitAt(x, y);
    const id = hit?.id ?? null;
    if (id !== this.hover) {
      this.hover = id;
      this.draw();
    }
    return id !== null;
  }

  pointerDown(x: number, y: number): void {
    const hit = this.hitAt(x, y);
    if (!hit) {
      return;
    }
    this.activate(hit.id);
  }

  wheel(deltaY: number): void {
    if (!this.doc || this.maxScroll <= 0) {
      return;
    }
    this.scroll = clamp(this.scroll + deltaY * 0.6, 0, this.maxScroll);
    this.hover = null;
    this.draw();
  }

  /** Escape goes back, digits and Backspace type a PIN. Returns true when the key was used. */
  keyDown(code: string): boolean {
    if (!this.doc) {
      return false;
    }
    if (code === 'Escape') {
      this.back();
      return true;
    }
    if (code === 'ArrowDown' || code === 'ArrowUp') {
      this.wheel(code === 'ArrowDown' ? 120 : -120);
      return true;
    }
    if (!this.currentPage()?.pin) {
      return false;
    }
    const digit = code.match(/^(?:Digit|Numpad)(\d)$/);
    if (digit) {
      this.activate(`key:${digit[1]}`);
      return true;
    }
    if (code === 'Backspace') {
      this.activate('key:del');
      return true;
    }
    return false;
  }

  private finish(): void {
    const done = this.done;
    this.done = null;
    done?.();
  }

  private currentPage(): AppPage | null {
    const id = this.page;
    return id && this.doc ? (this.doc.pages[id] ?? null) : null;
  }

  private activate(id: string): void {
    const page = this.currentPage();
    if (id === 'close') {
      this.close();
      return;
    }
    if (id === 'back') {
      this.back();
      return;
    }
    if (id.startsWith('key:') && page?.pin) {
      this.typePin(id.slice(4), page.pin);
      return;
    }
    if (id.startsWith('row:') && page?.rows) {
      const row = page.rows[Number(id.slice(4))];
      if (row?.kind === 'link') {
        this.goPage(row.to);
      } else if (row?.kind === 'button' || (row?.kind === 'note' && row.action)) {
        this.onAction?.(row.action ?? '');
      }
    }
  }

  private typePin(key: string, pin: NonNullable<AppPage['pin']>): void {
    const pageId = this.page ?? '';
    if (key === 'del') {
      this.pin = this.pin.slice(0, -1);
      this.pinMessage = '';
      this.draw();
      return;
    }
    if (this.pin.length >= PIN_LENGTH) {
      return;
    }
    this.pin += key;
    this.pinMessage = '';
    if (this.pin.length < PIN_LENGTH) {
      this.draw();
      return;
    }
    if (this.pin === pin.code) {
      this.onAction?.(`pin:${pageId}:ok`);
      // The PIN page leaves the history, so Back from the opened page skips it.
      this.stack.pop();
      this.goPage(pin.to);
      return;
    }
    this.pin = '';
    this.pinMessage = 'Wrong PIN. Try again.';
    this.shake = 380;
    this.onAction?.(`pin:${pageId}:wrong`);
    this.draw();
  }

  private hitAt(x: number, y: number): Hit | null {
    const lx = x / this.scale;
    const ly = y / this.scale;
    for (let index = this.hits.length - 1; index >= 0; index -= 1) {
      const hit = this.hits[index];
      if (lx >= hit.x && lx <= hit.x + hit.width && ly >= hit.y && ly <= hit.y + hit.height) {
        return hit;
      }
    }
    return null;
  }

  private draw(): void {
    this.root.removeChildren().forEach((child) => child.destroy({ children: true }));
    this.hits.length = 0;
    const page = this.currentPage();
    if (!page) {
      return;
    }
    const view = this.side / this.scale;
    const layer = new Container();
    layer.scale.set(this.scale);
    this.root.addChild(layer);

    const dim = new Graphics();
    dim.rect(0, 0, view, view).fill({ color: COLOR.night, alpha: 0.5 });
    layer.addChild(dim);

    const margin = Math.max(24, view * 0.06);
    const width = view - margin * 2;
    const offset = this.shake > 0 ? Math.sin(this.shake / 22) * 8 * (this.shake / 380) : 0;
    const panel = new Graphics();
    drawCard(panel, margin + offset, margin, width - 6, view - margin * 2 - 6, 6);
    layer.addChild(panel);

    const left = margin + 26 + offset;
    const right = margin + width - 26 + offset;
    const headerY = margin + 24;
    let titleX = left;
    if (this.stack.length > 1) {
      this.addRoundButton(layer, 'back', left, headerY, 'back');
      titleX = left + 56;
    }
    const title = new Text({
      text: page.title,
      style: { fill: INK, fontFamily: GAME_FONTS.display, fontWeight: '700', fontSize: 32 },
    });
    title.position.set(titleX, headerY + 2);
    layer.addChild(title);
    this.addRoundButton(layer, 'close', right - 44, headerY, 'close');

    const rule = new Graphics();
    rule.rect(left, headerY + 60, right - left, OUTLINE).fill({ color: COLOR.ink });
    rule.rect(left, headerY + 65, right - left, 1).fill({ color: COLOR.accent });
    layer.addChild(rule);

    this.listTop = headerY + 74;
    this.listHeight = margin + (view - margin * 2) - 24 - this.listTop;
    if (page.pin) {
      this.drawPin(layer, page.pin, left, right);
      return;
    }

    const content = new Container();
    content.position.set(0, this.listTop - this.scroll);
    let cursor = 0;
    (page.rows ?? []).forEach((row, index) => {
      cursor = this.drawRow(content, row, index, left, right - left, cursor);
    });
    const mask = new Graphics();
    mask.rect(left - 8, this.listTop, right - left + 16, this.listHeight).fill(0xffffff);
    content.mask = mask;
    layer.addChild(mask, content);
    this.maxScroll = Math.max(0, cursor - this.listHeight);
    this.scroll = clamp(this.scroll, 0, this.maxScroll);

    if (this.maxScroll > 0) {
      const track = this.listHeight;
      const thumb = Math.max(40, track * (this.listHeight / (cursor || 1)));
      const thumbY = this.listTop + (track - thumb) * (this.scroll / this.maxScroll);
      const bar = new Graphics();
      bar.rect(right + 10, thumbY, 3, thumb).fill({ color: COLOR.ink });
      layer.addChild(bar);
    }
  }

  private drawRow(content: Container, row: AppRow, index: number, x: number, width: number, y: number): number {
    if (row.kind === 'section') {
      const text = new Text({
        text: row.text.toUpperCase(),
        style: { fill: CSS.accent, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 12, letterSpacing: 2.5 },
      });
      text.position.set(x + 4, y + (index === 0 ? 2 : 16));
      content.addChild(text);
      return y + (index === 0 ? 26 : 40);
    }

    if (row.kind === 'note') {
      const text = new Text({
        text: row.text,
        style: {
          fill: toneColor(row.tone ?? 'muted'),
          fontFamily: GAME_FONTS.cozy,
          fontWeight: '600',
          fontSize: 14,
          fontStyle: 'italic',
          wordWrap: true,
          wordWrapWidth: width - 8,
          lineHeight: 20,
        },
      });
      text.position.set(x + 4, y + 8);
      content.addChild(text);
      if (row.action) {
        // A line you can tap wears the clickable yellow: a pale plate and an amber bar.
        const hot = this.hover === `row:${index}`;
        const plate = new Graphics();
        // Highlighter over the words, the way you would mark a line in a notebook.
        plate.rect(x - 2, y + 4, Math.min(width + 4, text.width + 12), text.height + 8).fill({ color: hot ? COLOR.action : COLOR.actionSoft });
        content.addChildAt(plate, content.getChildIndex(text));
        this.addListHit(`row:${index}`, x, y, width, text.height + 16);
      }
      return y + text.height + 18;
    }

    if (row.kind === 'log') {
      const time = new Text({
        text: row.time,
        style: { fill: MUTED, fontFamily: GAME_FONTS.mono, fontWeight: '500', fontSize: 12 },
      });
      const text = new Text({
        text: row.text,
        style: {
          fill: toneColor(row.tone ?? 'normal'),
          fontFamily: GAME_FONTS.cozy,
          fontWeight: '600',
          fontSize: 15,
          wordWrap: true,
          wordWrapWidth: width - 130,
          lineHeight: 20,
        },
      });
      time.position.set(x + 4, y + 13);
      text.position.set(x + 118, y + 10);
      const height = Math.max(40, text.height + 20);
      const line = new Graphics();
      line.rect(x, y + height - 1, width, 1).fill({ color: COLOR.lineSoft });
      if (row.tone === 'alert') {
        const mark = new Graphics();
        mark.roundRect(x + 104, y + 12, 4, height - 24, 2).fill({ color: COLOR.danger });
        content.addChild(mark);
      }
      if (row.clue) {
        content.addChild(clueMark(time.x, time.y, time.width), clueMark(text.x, text.y, text.width));
      }
      content.addChild(line, time, text);
      return y + height;
    }

    if (row.kind === 'button') {
      const id = `row:${index}`;
      const hot = this.hover === id;
      const button = new Graphics();
      if (row.danger) {
        // Destructive stays red, the one exception to yellow: it warns before it invites.
        drawDangerButton(button, x, y + 10, width - 3, 50, hot);
      } else {
        drawActionButton(button, x, y + 10, width - 3, 50, RADIUS, hot);
      }
      const label = new Text({
        text: row.label,
        anchor: 0.5,
        style: { fill: row.danger ? CSS.white : CSS.ink, fontFamily: GAME_FONTS.cozy, fontWeight: '700', fontSize: 18 },
      });
      const sink = hot ? SHADOW - 1 : 0;
      label.position.set(x + (width - 3) / 2 + sink, y + 35 + sink);
      content.addChild(button, label);
      this.addListHit(id, x, y + 10, width, 50);
      return y + 70;
    }

    const id = `row:${index}`;
    const isLink = row.kind === 'link';
    const hot = isLink && this.hover === id;
    const height = 54;
    const plate = new Graphics();
    // A ledger line, not a box. A link turns pale yellow under the pointer.
    if (hot) {
      plate.rect(x, y, width, height).fill({ color: COLOR.actionSoft });
    }
    plate.rect(x, y + height - 1, width, 1).fill({ color: LINE });
    const label = new Text({
      text: row.label,
      style: { fill: INK, fontFamily: GAME_FONTS.cozy, fontWeight: '700', fontSize: 16 },
    });
    label.anchor.set(0, 0.5);
    label.position.set(x + 4, y + height / 2);
    content.addChild(plate, label);
    const valueText = row.kind === 'info' ? row.value : (row.value ?? '');
    const valueRight = isLink ? x + width - 44 : x + width - 4;
    if (valueText) {
      const value = new Text({
        text: valueText,
        style: {
          fill: toneColor(row.tone ?? (isLink ? 'muted' : 'normal')),
          fontFamily: GAME_FONTS.cozy,
          fontWeight: '600',
          fontSize: 15,
        },
      });
      value.anchor.set(1, 0.5);
      value.position.set(valueRight, y + height / 2);
      if (row.kind === 'info' && row.clue) {
        content.addChild(clueMark(valueRight - value.width, y + height / 2 - value.height / 2, value.width));
      }
      content.addChild(value);
    }
    if (isLink) {
      // A small yellow tab with an arrow: this line opens something.
      const chevron = new Graphics();
      const box = 24;
      const bx = x + width - box - 6;
      const by = y + (height - box) / 2 - 1;
      drawActionOutline(chevron, bx, by, box, box, hot);
      const cx = bx + box / 2;
      const cy = by + box / 2;
      chevron
        .moveTo(cx - 3, cy - 6)
        .lineTo(cx + 3, cy)
        .lineTo(cx - 3, cy + 6)
        .stroke({ color: COLOR.ink, width: 2, cap: 'square', join: 'miter' });
      content.addChild(chevron);
      this.addListHit(id, x, y + 3, width, height - 6);
    }
    return y + height;
  }

  /** Only rows inside the visible list take a click. */
  private addListHit(id: string, x: number, y: number, width: number, height: number): void {
    const top = this.listTop - this.scroll + y;
    const visibleTop = Math.max(top, this.listTop);
    const visibleBottom = Math.min(top + height, this.listTop + this.listHeight);
    if (visibleBottom <= visibleTop) {
      return;
    }
    this.hits.push({ id, x, y: visibleTop, width, height: visibleBottom - visibleTop });
  }

  private drawPin(layer: Container, pin: NonNullable<AppPage['pin']>, left: number, right: number): void {
    const center = (left + right) / 2;
    const hint = new Text({
      text: pin.hint,
      anchor: { x: 0.5, y: 0 },
      style: {
        fill: SOFT_INK,
        fontFamily: GAME_FONTS.cozy,
        fontWeight: '600',
        fontSize: 16,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: right - left - 40,
        lineHeight: 22,
      },
    });
    hint.position.set(center, this.listTop + 6);
    layer.addChild(hint);

    const dotsY = hint.y + hint.height + 34;
    const dots = new Graphics();
    for (let index = 0; index < PIN_LENGTH; index += 1) {
      const dx = center + (index - (PIN_LENGTH - 1) / 2) * 34;
      if (index < this.pin.length) {
        dots.circle(dx, dotsY, 9).fill({ color: COLOR.accent });
      } else {
        dots.circle(dx, dotsY, 9).stroke({ color: COLOR.ink, width: 2 });
      }
    }
    layer.addChild(dots);
    if (this.pinMessage) {
      const message = new Text({
        text: this.pinMessage,
        anchor: { x: 0.5, y: 0 },
        style: { fill: ALERT, fontFamily: GAME_FONTS.cozy, fontWeight: '700', fontSize: 14 },
      });
      message.position.set(center, dotsY + 18);
      layer.addChild(message);
    }

    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
    const size = Math.min(64, (this.listTop + this.listHeight - dotsY - 60) / 4 - 12);
    const gap = 14;
    const gridTop = dotsY + 46;
    keys.forEach((key, index) => {
      if (!key) {
        return;
      }
      const column = index % 3;
      const line = Math.floor(index / 3);
      const kx = center + (column - 1) * (size + gap) - size / 2;
      const ky = gridTop + line * (size + gap);
      const id = `key:${key}`;
      const hot = this.hover === id;
      const button = new Graphics();
      drawActionOutline(button, kx, ky, size, size, hot);
      const label = new Text({
        text: key === 'del' ? '⌫' : key,
        anchor: 0.5,
        style: { fill: INK, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: key === 'del' ? 20 : 24 },
      });
      label.position.set(kx + size / 2, ky + size / 2);
      layer.addChild(button, label);
      this.hits.push({ id, x: kx, y: ky, width: size, height: size });
    });
  }

  private addRoundButton(layer: Container, id: string, x: number, y: number, icon: 'back' | 'close'): void {
    const size = 44;
    const hot = this.hover === id;
    const button = new Graphics();
    drawActionOutline(button, x, y, size, size, hot);
    const cx = x + size / 2;
    const cy = y + size / 2;
    const stroke = { color: CSS.ink, width: 2.5, cap: 'square', join: 'miter' } as const;
    if (icon === 'close') {
      button.moveTo(cx - 7, cy - 7).lineTo(cx + 7, cy + 7).moveTo(cx + 7, cy - 7).lineTo(cx - 7, cy + 7).stroke(stroke);
    } else {
      button.moveTo(cx + 3, cy - 8).lineTo(cx - 5, cy).lineTo(cx + 3, cy + 8).stroke(stroke);
    }
    layer.addChild(button);
    this.hits.push({ id, x, y, width: size, height: size });
  }
}

/** A highlighter stroke behind a word, slightly past its ends, the way you mark a clue in a notebook. */
function clueMark(x: number, y: number, width: number): Graphics {
  return new Graphics()
    .poly([x - 5, y + 3, x + width + 6, y + 1, x + width + 4, y + 19, x - 4, y + 21])
    .fill({ color: COLOR.action, alpha: 0.9 });
}

function toneColor(tone: AppTone): string {
  if (tone === 'muted') {
    return MUTED;
  }
  if (tone === 'alert') {
    return ALERT;
  }
  if (tone === 'good') {
    return GOOD;
  }
  return INK;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
