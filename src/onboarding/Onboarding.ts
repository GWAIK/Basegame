import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { COLOR, CSS, drawActionButton, drawActionOutline, drawCard, OUTLINE, RADIUS, SHADOW } from '../theme/palette';

/** Which drawing sits above the words. */
export type OnboardingArt = 'timer' | 'task' | 'phone';

export interface OnboardingPage {
  art: OnboardingArt;
  title: string;
  text: string;
}

/** Frame side the sizes below were picked for. */
const BASE_SIDE = 900;
const ART_Y = 300;
const TITLE_Y = 520;
const TITLE_SIZE = 42;
const TEXT_SIZE = 20;
const TEXT_WIDTH = 520;
const DOTS_Y = 680;
const BUTTON_Y = 720;
const BUTTON_W = 320;
const BUTTON_H = 58;
const SLIDE_MS = 260;
/** The Skip button, top right. */
const SKIP_W = 84;
const SKIP_H = 38;
const SKIP_X = BASE_SIDE - 44 - SKIP_W;
const SKIP_Y = 48;

/**
 * First-run screens, the way phone apps greet a new user: one idea per page,
 * a drawing, a short title, one sentence, page dots, Continue, and Skip in the corner.
 */
export class Onboarding {
  readonly root = new Container({ label: 'onboarding' });

  private readonly backdrop = new Graphics();
  private readonly page = new Container();
  private readonly art = new Graphics();
  private readonly artText: Text;
  private readonly coinText: Text;
  private readonly title: Text;
  private readonly body: Text;
  private readonly dots = new Graphics();
  private readonly button = new Graphics();
  private readonly buttonLabel: Text;
  private readonly skipMark = new Graphics();
  private readonly skip: Text;
  private pages: readonly OnboardingPage[] = [];
  private index = 0;
  private side = BASE_SIDE;
  private hot: 'button' | 'skip' | null = null;
  private elapsed = 0;
  private slide = 1;
  private resolve: (() => void) | null = null;

  constructor() {
    this.root.visible = false;
    this.root.eventMode = 'none';
    this.artText = new Text({
      text: '',
      style: { fill: CSS.ink, fontFamily: GAME_FONTS.mono, fontWeight: '600', fontSize: 56 },
    });
    this.artText.anchor.set(0.5);
    this.coinText = new Text({
      text: '+10',
      style: { fill: CSS.accent, fontFamily: GAME_FONTS.mono, fontWeight: '700', fontSize: 30 },
    });
    this.coinText.anchor.set(0, 0.5);
    this.title = new Text({
      text: '',
      style: { fill: CSS.ink, fontFamily: GAME_FONTS.display, fontWeight: '700', fontSize: TITLE_SIZE, align: 'center' },
    });
    this.title.anchor.set(0.5, 0);
    this.body = new Text({
      text: '',
      style: {
        fill: CSS.inkSoft,
        fontFamily: GAME_FONTS.cozy,
        fontSize: TEXT_SIZE,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: TEXT_WIDTH,
        lineHeight: TEXT_SIZE * 1.45,
      },
    });
    this.body.anchor.set(0.5, 0);
    this.buttonLabel = new Text({
      text: '',
      style: { fill: CSS.ink, fontFamily: GAME_FONTS.cozy, fontWeight: '700', fontSize: 20 },
    });
    this.buttonLabel.anchor.set(0.5);
    this.skip = new Text({
      text: 'Skip',
      style: { fill: CSS.ink, fontFamily: GAME_FONTS.cozy, fontWeight: '600', fontSize: 17 },
    });
    this.skip.anchor.set(0.5, 0.5);
    this.page.addChild(this.art, this.artText, this.coinText, this.title, this.body);
    this.root.addChild(this.backdrop, this.page, this.dots, this.button, this.buttonLabel, this.skipMark, this.skip);
  }

  get isOpen(): boolean {
    return this.root.visible;
  }

  show(pages: readonly OnboardingPage[]): Promise<void> {
    if (pages.length === 0) {
      return Promise.resolve();
    }
    this.finish();
    this.pages = pages;
    this.index = 0;
    this.slide = 1;
    this.elapsed = 0;
    this.root.visible = true;
    this.layout();
    return new Promise((resolve) => {
      this.resolve = resolve;
    });
  }

  resize(side: number): void {
    this.side = side;
    if (this.isOpen) {
      this.layout();
    }
  }

  update(deltaMS: number): void {
    if (!this.isOpen) {
      return;
    }
    this.elapsed += deltaMS;
    if (this.slide < 1) {
      this.slide = Math.min(1, this.slide + deltaMS / SLIDE_MS);
      const t = 1 - (1 - this.slide) ** 3;
      this.page.alpha = t;
      this.page.x = (1 - t) * 40 * this.scale;
    }
    // The timer drawing ticks, so the first page feels alive.
    if (this.current?.art === 'timer') {
      this.drawArt();
    }
  }

  hoverAt(x: number, y: number): boolean {
    const hot = this.hit(x, y);
    if (hot !== this.hot) {
      this.hot = hot;
      this.drawControls();
    }
    return hot !== null;
  }

  pointerDown(x: number, y: number): void {
    const hit = this.hit(x, y);
    if (hit === 'button') {
      this.next();
    } else if (hit === 'skip') {
      this.finish();
    }
  }

  /** Enter and Space go on, the arrows turn pages, Escape skips. */
  keyDown(code: string): boolean {
    if (code === 'Enter' || code === 'Space' || code === 'ArrowRight') {
      this.next();
      return true;
    }
    if (code === 'ArrowLeft') {
      if (this.index > 0) {
        this.goTo(this.index - 1);
      }
      return true;
    }
    if (code === 'Escape') {
      this.finish();
      return true;
    }
    return false;
  }

  private get scale(): number {
    return this.side / BASE_SIDE;
  }

  private get current(): OnboardingPage | undefined {
    return this.pages[this.index];
  }

  private get isLast(): boolean {
    return this.index >= this.pages.length - 1;
  }

  private next(): void {
    if (this.isLast) {
      this.finish();
    } else {
      this.goTo(this.index + 1);
    }
  }

  private goTo(index: number): void {
    this.index = index;
    this.slide = 0;
    this.page.alpha = 0;
    this.elapsed = 0;
    this.layout();
  }

  private finish(): void {
    this.root.visible = false;
    this.hot = null;
    const resolve = this.resolve;
    this.resolve = null;
    resolve?.();
  }

  private hit(x: number, y: number): 'button' | 'skip' | null {
    const s = this.scale;
    const bx = (BASE_SIDE - BUTTON_W) / 2 * s;
    if (x >= bx && x <= bx + BUTTON_W * s && y >= BUTTON_Y * s && y <= (BUTTON_Y + BUTTON_H) * s) {
      return 'button';
    }
    if (
      !this.isLast
      && x >= SKIP_X * s && x <= (SKIP_X + SKIP_W + SHADOW) * s
      && y >= SKIP_Y * s && y <= (SKIP_Y + SKIP_H + SHADOW) * s
    ) {
      return 'skip';
    }
    return null;
  }

  private layout(): void {
    const page = this.current;
    if (!page) {
      return;
    }
    const s = this.scale;
    const center = this.side / 2;
    this.backdrop.clear();
    this.backdrop.rect(0, 0, this.side, this.side).fill({ color: COLOR.paper });
    // The planner's dot grid.
    const step = 40 * s;
    for (let y = step; y < this.side; y += step) {
      for (let x = step; x < this.side; x += step) {
        this.backdrop.circle(x, y, 1.4 * s).fill({ color: COLOR.line });
      }
    }

    this.title.text = page.title;
    this.title.style.fontSize = TITLE_SIZE * s;
    this.title.position.set(center, TITLE_Y * s);
    this.body.text = page.text;
    this.body.style.fontSize = TEXT_SIZE * s;
    this.body.style.wordWrapWidth = TEXT_WIDTH * s;
    this.body.style.lineHeight = TEXT_SIZE * 1.45 * s;
    this.body.position.set(center, (TITLE_Y + 66) * s);
    this.drawArt();
    this.drawControls();
  }

  private drawControls(): void {
    const s = this.scale;
    const center = this.side / 2;
    // Page dots: the current one is a longer ink pill.
    this.dots.clear();
    const gap = 18 * s;
    const long = 26 * s;
    const dot = 8 * s;
    const count = this.pages.length;
    let x = center - (long + (count - 1) * (dot + gap)) / 2;
    this.pages.forEach((_page, i) => {
      const width = i === this.index ? long : dot;
      this.dots.roundRect(x, DOTS_Y * s - dot / 2, width, dot, dot / 2).fill({ color: i === this.index ? COLOR.ink : COLOR.line });
      x += width + gap;
    });

    const bx = (BASE_SIDE - BUTTON_W) / 2 * s;
    const hot = this.hot === 'button';
    this.button.clear();
    drawActionButton(this.button, bx, BUTTON_Y * s, BUTTON_W * s, BUTTON_H * s, RADIUS, hot);
    const sink = hot ? SHADOW - 1 : 0;
    this.buttonLabel.text = this.isLast ? 'Get Started' : 'Continue';
    this.buttonLabel.style.fontSize = 20 * s;
    this.buttonLabel.position.set(center + sink, (BUTTON_Y + BUTTON_H / 2) * s + sink);

    // Skip: a small secondary button (paper face, yellow shadow), gone on the last page.
    this.skip.visible = !this.isLast;
    this.skipMark.clear();
    if (!this.isLast) {
      const skipHot = this.hot === 'skip';
      drawActionOutline(this.skipMark, SKIP_X * s, SKIP_Y * s, SKIP_W * s, SKIP_H * s, skipHot);
      this.skip.style.fontSize = 17 * s;
      this.skip.position.set((SKIP_X + SKIP_W / 2) * s, (SKIP_Y + SKIP_H / 2) * s);
    }
  }

  private drawArt(): void {
    const page = this.current;
    if (!page) {
      return;
    }
    const s = this.scale;
    const cx = this.side / 2;
    const cy = ART_Y * s;
    const g = this.art;
    g.clear();
    this.artText.visible = false;
    this.coinText.visible = false;
    if (page.art === 'timer') {
      const r = 140 * s;
      g.circle(cx + 6 * s, cy + 6 * s, r).fill({ color: COLOR.ink });
      g.circle(cx, cy, r).fill({ color: COLOR.paper }).stroke({ color: COLOR.ink, width: OUTLINE });
      // Minute ticks.
      for (let i = 0; i < 60; i += 1) {
        const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
        const inner = r - (i % 5 === 0 ? 20 : 11) * s;
        g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
          .lineTo(cx + Math.cos(a) * (r - 6 * s), cy + Math.sin(a) * (r - 6 * s))
          .stroke({ color: i % 5 === 0 ? COLOR.ink : COLOR.line, width: (i % 5 === 0 ? 2.5 : 1.5) * s });
      }
      // The red pen arc of the session left, slowly running down.
      const left = 0.82 - ((this.elapsed / 1000) % 60) / 600;
      const start = -Math.PI / 2;
      const arcR = r - 32 * s;
      g.moveTo(cx + Math.cos(start) * arcR, cy + Math.sin(start) * arcR);
      g.arc(cx, cy, arcR, start, start + left * Math.PI * 2).stroke({ color: COLOR.accent, width: 8 * s, cap: 'round' });
      const seconds = Math.max(0, 25 * 60 - Math.floor(this.elapsed / 1000));
      this.artText.text = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
      this.artText.style.fontSize = 52 * s;
      this.artText.position.set(cx, cy);
      this.artText.visible = true;
      return;
    }
    if (page.art === 'task') {
      // A to-do card: one task picked, the rest waiting.
      const w = 340 * s;
      const h = 220 * s;
      const x = cx - w / 2;
      const y = cy - h / 2;
      drawCard(g, x, y, w, h, 6 * s);
      g.moveTo(x + 44 * s, y).lineTo(x + 44 * s, y + h).stroke({ color: COLOR.accent, width: 1.5 * s, alpha: 0.6 });
      const rows = [0.62, 0.48, 0.55];
      rows.forEach((length, i) => {
        const ry = y + (58 + i * 56) * s;
        const box = 22 * s;
        const bx = x + 66 * s;
        g.rect(bx, ry - box / 2, box, box).stroke({ color: i === 0 ? COLOR.ink : COLOR.line, width: 2 * s });
        g.roundRect(bx + 40 * s, ry - 5 * s, (w - 130 * s) * length, 10 * s, 5 * s).fill({ color: i === 0 ? COLOR.ink : COLOR.line });
      });
      return;
    }
    // A phone lying still, its timer running, and a coin earned.
    const w = 170 * s;
    const h = 300 * s;
    const x = cx - w / 2 - 30 * s;
    const y = cy - h / 2;
    g.roundRect(x + 6 * s, y + 6 * s, w, h, 26 * s).fill({ color: COLOR.ink });
    g.roundRect(x, y, w, h, 26 * s).fill({ color: COLOR.paper }).stroke({ color: COLOR.ink, width: 3 * s });
    g.roundRect(x + 14 * s, y + 30 * s, w - 28 * s, h - 60 * s, 8 * s).fill({ color: COLOR.paperDim });
    g.roundRect(cx - 30 * s - 22 * s, y + 12 * s, 44 * s, 8 * s, 4 * s).fill({ color: COLOR.ink });
    this.artText.text = '24:59';
    this.artText.style.fontSize = 34 * s;
    this.artText.position.set(x + w / 2, cy);
    this.artText.visible = true;
    // The game's coin (red pen ring and dot) by the phone's corner, with what a session earns.
    const coinX = x + w + 4 * s;
    const coinY = y + 50 * s;
    const coinR = 26 * s;
    g.circle(coinX, coinY, coinR).fill({ color: COLOR.paper }).stroke({ color: COLOR.accent, width: 5 * s });
    g.circle(coinX, coinY, coinR * 0.38).fill({ color: COLOR.accent });
    this.coinText.style.fontSize = 30 * s;
    this.coinText.position.set(coinX + coinR + 10 * s, coinY);
    this.coinText.visible = true;
  }
}
