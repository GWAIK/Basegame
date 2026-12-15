import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { SHOP_ITEMS, type ShopItem, type ShopKind } from './catalog';
import type { Wallet } from './Wallet';
import { COLOR, CSS, drawActionButton, drawActionOutline, drawCard, OUTLINE, RADIUS, SHADOW } from '../theme/palette';


interface Hit {
  id: 'close' | string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The menu shop, drawn inside the square frame.
 * A coin chip stays on the menu. Opening the shop lists decor and maps.
 */
export class ShopScreen {
  readonly root = new Container({ label: 'shop' });
  onPurchase: ((itemId: string, bought: boolean) => void) | null = null;

  private readonly wallet: Wallet;
  private open = false;
  private onMenu = false;
  private side = 1;
  private hover: string | null = null;
  private scroll = 0;
  private maxScroll = 0;
  private listTop = 0;
  private listHeight = 0;
  private listX = 0;
  private readonly hits: Hit[] = [];
  private faceKey = '';

  private chapterId: string | null = null;

  constructor(wallet: Wallet) {
    this.wallet = wallet;
    wallet.onChange = () => {
      this.faceKey = '';
      this.draw();
    };
    this.root.visible = false;
  }

  get isOpen(): boolean {
    return this.open;
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    this.faceKey = '';
    this.draw();
  }

  /** The coin chip is only for the menu. Leaving the menu also closes the shop. */
  /** Items tied to another chapter stay off the shelves. */
  setChapter(chapterId: string | null): void {
    this.chapterId = chapterId;
  }

  setOnMenu(onMenu: boolean): void {
    this.onMenu = onMenu;
    if (!onMenu) {
      this.open = false;
      this.scroll = 0;
    }
    this.faceKey = '';
    this.draw();
  }

  openShop(): void {
    if (!this.onMenu) {
      return;
    }
    this.open = true;
    this.scroll = 0;
    this.faceKey = '';
    this.draw();
  }

  close(): void {
    if (!this.open) {
      return;
    }
    this.open = false;
    this.hover = null;
    this.scroll = 0;
    this.faceKey = '';
    this.draw();
  }

  /** Screen point inside the frame. */
  hoverAt(x: number, y: number): boolean {
    const next = this.hitAt(x, y);
    if (next !== this.hover) {
      this.hover = next;
      this.faceKey = '';
      this.draw();
    }
    return next !== null;
  }

  pointerDown(x: number, y: number): void {
    const id = this.hitAt(x, y);
    if (id === 'close') {
      this.close();
      return;
    }
    if (!id) {
      return;
    }
    const bought = this.wallet.buy(id);
    this.onPurchase?.(id, bought);
  }

  wheel(deltaY: number): void {
    if (!this.open || this.maxScroll <= 0) {
      return;
    }
    this.scroll = clamp(this.scroll + deltaY * 0.4, 0, this.maxScroll);
    this.faceKey = '';
    this.draw();
  }

  private hitAt(x: number, y: number): string | null {
    for (const hit of this.hits) {
      if (x >= hit.x && x <= hit.x + hit.width && y >= hit.y && y <= hit.y + hit.height) {
        return hit.id;
      }
    }
    return null;
  }

  private draw(): void {
    this.root.visible = this.onMenu;
    if (!this.onMenu) {
      return;
    }
    const key = [
      this.open ? 'open' : 'chip',
      this.side,
      this.wallet.coins,
      this.hover ?? '',
      this.scroll.toFixed(1),
      SHOP_ITEMS.map((item) => (this.wallet.owns(item.id) ? '1' : this.wallet.isOnSale(item) ? '0' : '-')).join(''),
    ].join('|');
    if (key === this.faceKey) {
      return;
    }
    this.faceKey = key;
    this.hits.length = 0;
    this.root.removeChildren().forEach((child) => child.destroy({ children: true }));
    if (this.open) {
      this.drawShop();
      return;
    }
    this.drawChip(this.side - 28, 36);
  }

  private drawChip(right: number, top: number): void {
    const label = coinLabel(this.wallet.coins, 18);
    const width = label.width + 40;
    const height = 34;
    const x = right - width;
    const plate = new Graphics();
    drawCard(plate, x, top, width, height, 3);
    drawCoin(plate, x + 16, top + height / 2, 7);
    label.position.set(x + 30, top + height / 2);
    this.root.addChild(plate, label);
  }

  private drawShop(): void {
    const pad = 22;
    const panel = new Graphics();
    drawCard(panel, pad, pad, this.side - pad * 2 - 6, this.side - pad * 2 - 6, 6);
    this.root.addChild(panel);
    const inner = pad + 26;
    const right = this.side - pad - 6 - 26;

    const eyebrow = new Text({
      text: 'FOCUS TOGETHER',
      style: { fill: CSS.accent, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 12, letterSpacing: 2.5 },
    });
    eyebrow.position.set(inner, pad + 22);
    const title = new Text({
      text: 'Shop',
      style: { fill: CSS.ink, fontFamily: GAME_FONTS.display, fontWeight: '700', fontSize: 40 },
    });
    title.position.set(inner, pad + 36);
    this.root.addChild(eyebrow, title);

    const closeSize = 36;
    const closeX = right - closeSize;
    const closeY = pad + 30;
    const close = new Graphics();
    const hot = this.hover === 'close';
    drawActionOutline(close, closeX, closeY, closeSize, closeSize, hot);
    close
      .moveTo(closeX + 12, closeY + 12)
      .lineTo(closeX + closeSize - 12, closeY + closeSize - 12)
      .moveTo(closeX + closeSize - 12, closeY + 12)
      .lineTo(closeX + 12, closeY + closeSize - 12)
      .stroke({ color: COLOR.ink, width: 2, cap: 'square' });
    this.root.addChild(close);
    this.hits.push({ id: 'close', x: closeX, y: closeY, width: closeSize + SHADOW, height: closeSize + SHADOW });

    const coins = coinLabel(this.wallet.coins, 20);
    coins.anchor.set(1, 0.5);
    coins.position.set(closeX - 22, closeY + closeSize / 2);
    const coinMark = new Graphics();
    drawCoin(coinMark, closeX - 22 - coins.width - 14, closeY + closeSize / 2, 7);
    this.root.addChild(coinMark, coins);

    // Ledger rule under the header: ink, then a thin red line.
    const rule = new Graphics();
    rule.rect(inner, pad + 92, right - inner, OUTLINE).fill({ color: COLOR.ink });
    rule.rect(inner, pad + 97, right - inner, 1).fill({ color: COLOR.accent });
    this.root.addChild(rule);

    this.listTop = pad + 112;
    this.listX = inner;
    this.listHeight = this.side - pad - 30 - this.listTop;
    const content = new Container();
    content.position.set(inner, this.listTop - this.scroll);
    let cursor = 0;
    const width = right - inner;
    // Only what can be bought right now: on sale, not owned, affordable. Empty sections are left out.
    const sections: [string, ShopKind][] = [['Special', 'special'], ['Utility', 'utility'], ['Decor', 'decor'], ['Maps', 'map']];
    let shown = 0;
    for (const [label, kind] of sections) {
      const items = this.buyable(kind);
      if (items.length > 0) {
        cursor = this.addSection(content, label, items, shown === 0 ? cursor : cursor + 10, width);
        shown += 1;
      }
    }
    if (shown === 0) {
      this.addEmpty(content, width);
    }
    const mask = new Graphics();
    mask.rect(inner - 4, this.listTop, width + 12, this.listHeight).fill(0xffffff);
    content.mask = mask;
    this.root.addChild(mask, content);
    this.maxScroll = Math.max(0, cursor - this.listHeight);
    this.scroll = clamp(this.scroll, 0, this.maxScroll);
  }

  private buyable(kind: ShopKind): ShopItem[] {
    return SHOP_ITEMS.filter(
      (entry) =>
        entry.kind === kind &&
        (!entry.chapter || entry.chapter === this.chapterId) &&
        this.wallet.isOnSale(entry) &&
        !this.wallet.owns(entry.id) &&
        this.wallet.coins >= entry.price,
    );
  }

  private addSection(content: Container, title: string, items: readonly ShopItem[], y: number, width: number): number {
    const heading = new Text({
      text: title.toUpperCase(),
      style: { fill: CSS.accent, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 13, letterSpacing: 2.5 },
    });
    heading.position.set(0, y);
    content.addChild(heading);
    let cursor = y + 26;
    for (const item of items) {
      this.addRow(content, item, cursor, width);
      cursor += ROW_HEIGHT;
    }
    return cursor;
  }

  private addEmpty(content: Container, width: number): void {
    const label = new Text({
      text: 'Nothing for sale right now.\nKeep focusing to earn coins.',
      style: {
        fill: CSS.muted,
        fontFamily: GAME_FONTS.display,
        fontWeight: '600',
        fontStyle: 'italic',
        fontSize: 20,
        align: 'center',
        lineHeight: 30,
      },
    });
    label.anchor.set(0.5, 0);
    label.position.set(width / 2, 40);
    content.addChild(label);
  }

  private addRow(content: Container, item: ShopItem, y: number, width: number): void {
    const owned = this.wallet.owns(item.id);
    const affordable = this.wallet.coins >= item.price;
    const hot = this.hover === item.id;
    // A ledger line: no box, an ink rule on top, a light one under.
    const row = new Graphics();
    row.rect(0, y, width, 1).fill({ color: COLOR.ink });
    row.rect(0, y + ROW_HEIGHT - 1, width, 1).fill({ color: COLOR.line });
    const name = new Text({
      text: item.name,
      style: { fill: CSS.ink, fontFamily: GAME_FONTS.display, fontWeight: '700', fontSize: 20 },
    });
    name.position.set(0, y + 10);
    const blurb = new Text({
      text: item.blurb,
      style: {
        fill: CSS.inkSoft,
        fontFamily: GAME_FONTS.cozy,
        fontWeight: '500',
        fontSize: 13,
        wordWrap: true,
        wordWrapWidth: width - 140,
      },
    });
    blurb.position.set(0, y + 38);
    content.addChild(row, name, blurb);

    const buttonW = 96;
    const buttonH = 36;
    const buttonX = width - buttonW - SHADOW;
    const buttonY = y + (ROW_HEIGHT - buttonH) / 2 - 1;
    const button = new Graphics();
    let captionText = `${item.price}`;
    let captionFill: string = CSS.ink;
    if (owned) {
      captionText = '✓ Owned';
      captionFill = CSS.good;
    } else if (affordable) {
      drawActionButton(button, buttonX, buttonY, buttonW, buttonH, RADIUS, hot);
    } else {
      // Too expensive: not clickable, so not yellow. A dashed-looking empty slot.
      button.roundRect(buttonX, buttonY, buttonW, buttonH, RADIUS).stroke({ color: COLOR.line, width: OUTLINE });
      captionFill = CSS.faint;
    }
    const caption = new Text({
      text: captionText,
      anchor: 0.5,
      style: { fill: captionFill, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 15 },
    });
    const sink = hot && affordable && !owned ? SHADOW - 1 : 0;
    const showCoin = !owned;
    const captionX = buttonX + buttonW / 2 + (showCoin ? 9 : 0) + sink;
    caption.position.set(captionX, buttonY + buttonH / 2 + sink);
    content.addChild(button, caption);
    if (showCoin) {
      const coin = new Graphics();
      drawCoin(coin, captionX - caption.width / 2 - 11, buttonY + buttonH / 2 + sink, 6, !affordable);
      content.addChild(coin);
    }
    if (!owned) {
      const screenY = this.listTop - this.scroll + buttonY;
      if (screenY + buttonH >= this.listTop && screenY <= this.listTop + this.listHeight) {
        this.hits.push({
          id: item.id,
          x: this.listX + buttonX,
          y: screenY,
          width: buttonW + SHADOW,
          height: buttonH + SHADOW,
        });
      }
    }
  }
}

const ROW_HEIGHT = 70;

function coinLabel(coins: number, size: number): Text {
  return new Text({
    text: `${coins}`,
    anchor: { x: 0, y: 0.5 },
    style: { fill: CSS.ink, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: size },
  });
}

/** A coin stamped in red pen: a ring and a dot. Faint when it cannot be spent. */
function drawCoin(graphics: Graphics, x: number, y: number, radius: number, faint = false): void {
  const color = faint ? COLOR.line : COLOR.accent;
  graphics.circle(x, y, radius).stroke({ color, width: 2 });
  graphics.circle(x, y, radius * 0.35).fill({ color });
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
