import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { COLOR, CSS, OUTLINE, RADIUS } from '../theme/palette';

/** Frame side the sizes below were picked for. */
const BASE_SIDE = 900;
const LEFT = 36;
const TOP = 40;
const HEIGHT = 44;
const PAD = 14;
const COIN_RADIUS = 10;
const GAP = 10;
const NUMBER_SIZE = 25;
const SHADOW = 3;
/** Wait after the badge shows up before counting, so the eye finds it first. */
const GAIN_DELAY_MS = 450;
const COUNT_MS = 900;
const FLOAT_MS = 1500;

/**
 * The wallet, always in the top-left corner: a paper chip with a red-pen coin and the count.
 * A gain counts up with a little pop and a "+10" that floats away, so earning is never missed.
 * Spending snaps. It waits while hidden, so coins earned behind a black screen count up on return.
 */
export class CoinBadge {
  readonly root = new Container({ label: 'coin-badge' });

  private readonly chip = new Container();
  private readonly plate = new Graphics();
  private readonly coin = new Graphics();
  private readonly count: Text;
  private readonly gain: Text;
  private side = BASE_SIDE;
  private shown: number | null = null;
  private from = 0;
  private to = 0;
  private wait = 0;
  private elapsed = -1;

  constructor() {
    this.root.eventMode = 'none';
    this.count = new Text({
      text: '0',
      style: { fill: CSS.ink, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: NUMBER_SIZE },
    });
    this.count.anchor.set(0, 0.5);
    this.gain = new Text({
      text: '',
      style: {
        fill: CSS.accent,
        fontFamily: GAME_FONTS.mono,
        fontWeight: '700',
        fontSize: NUMBER_SIZE,
        stroke: { color: COLOR.paper, width: 5, join: 'round' },
      },
    });
    this.gain.anchor.set(0, 0.5);
    this.gain.visible = false;
    this.chip.addChild(this.plate, this.coin, this.count);
    this.root.addChild(this.chip, this.gain);
  }

  resize(side: number): void {
    this.side = side;
    this.layout();
  }

  /**
   * Follows the wallet. Call every frame with the current coins and whether the badge may show.
   */
  update(deltaMS: number, coins: number, visible: boolean): void {
    this.root.visible = visible;
    if (this.shown === null) {
      this.setShown(coins);
    }
    if (this.elapsed < 0 && coins !== this.to) {
      if (coins > (this.shown ?? 0)) {
        this.from = this.shown ?? 0;
        this.to = coins;
        this.wait = GAIN_DELAY_MS;
        this.elapsed = 0;
        this.gain.text = `+${coins - this.from}`;
      } else {
        this.to = coins;
        this.setShown(coins);
      }
    }
    if (this.elapsed < 0 || !visible) {
      return;
    }
    if (this.wait > 0) {
      this.wait -= deltaMS;
      return;
    }
    this.elapsed += deltaMS;
    const t = Math.min(1, this.elapsed / COUNT_MS);
    this.setShown(Math.round(this.from + (this.to - this.from) * easeOut(t)));
    // A pop on the chip while it counts.
    const pop = Math.sin(Math.min(1, this.elapsed / 420) * Math.PI);
    this.chip.scale.set(1 + pop * 0.18);
    // "+10" rises from beside the chip and fades.
    const f = Math.min(1, this.elapsed / FLOAT_MS);
    const scale = this.side / BASE_SIDE;
    this.gain.visible = f < 1;
    this.gain.alpha = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4;
    this.gain.position.set(
      this.chipWidth() * scale + 10 * scale,
      (HEIGHT / 2) * scale - easeOut(f) * 26 * scale,
    );
    if (this.elapsed >= Math.max(COUNT_MS, FLOAT_MS)) {
      this.elapsed = -1;
      this.chip.scale.set(1);
      this.gain.visible = false;
      this.setShown(this.to);
    }
  }

  private setShown(value: number): void {
    if (this.shown === value) {
      return;
    }
    const before = this.count.text.length;
    this.shown = value;
    this.to = this.elapsed < 0 ? value : this.to;
    this.count.text = `${value}`;
    if (this.count.text.length !== before) {
      this.layout();
    }
  }

  private chipWidth(): number {
    return PAD + COIN_RADIUS * 2 + GAP + this.count.width / (this.side / BASE_SIDE || 1) + PAD;
  }

  private layout(): void {
    const scale = this.side / BASE_SIDE;
    this.root.position.set(LEFT * scale, TOP * scale);
    this.count.style.fontSize = NUMBER_SIZE * scale;
    this.gain.style.fontSize = NUMBER_SIZE * scale;
    this.gain.style.stroke = { color: COLOR.paper, width: 5 * scale, join: 'round' };
    const width = this.chipWidth() * scale;
    const height = HEIGHT * scale;
    // The chip scales around its left middle, so the pop stays in the corner.
    this.chip.pivot.set(0, height / 2);
    this.chip.position.set(0, height / 2);
    this.plate.clear();
    this.plate.roundRect(SHADOW * scale, SHADOW * scale, width, height, RADIUS * scale).fill({ color: COLOR.ink });
    this.plate
      .roundRect(0, 0, width, height, RADIUS * scale)
      .fill({ color: COLOR.paper })
      .stroke({ color: COLOR.ink, width: OUTLINE });
    const coinX = (PAD + COIN_RADIUS) * scale;
    this.coin.clear();
    this.coin.circle(coinX, height / 2, COIN_RADIUS * scale).stroke({ color: COLOR.accent, width: 2.5 * scale });
    this.coin.circle(coinX, height / 2, COIN_RADIUS * scale * 0.38).fill({ color: COLOR.accent });
    this.count.position.set((PAD + COIN_RADIUS * 2 + GAP) * scale, height / 2 + 1 * scale);
  }
}

function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}
