import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';

/** Milliseconds for each beat of the card. */
const TIMING = {
  blackIn: 500,
  textIn: 700,
  hold: 1800,
  textOut: 600,
};

/**
 * "Chapter 1" and the chapter name on black, the first time a chapter starts.
 * It ends on black, so the focus picker opens behind it without a flash.
 * A click or Enter, Space, or Escape skips to the end.
 */
export class ChapterCard {
  readonly root = new Container({ label: 'chapter-card' });

  private readonly black = new Graphics();
  private readonly words = new Container();
  private side = 1;
  private title = '';
  private name = '';
  private elapsed = 0;
  private done: (() => void) | null = null;

  constructor() {
    this.root.addChild(this.black, this.words);
    this.root.visible = false;
  }

  get isOpen(): boolean {
    return this.root.visible;
  }

  /** Resolves once the card has faded its words out. The black stays until close(). */
  play(title: string, name: string): Promise<void> {
    this.finish();
    this.title = title;
    this.name = name;
    this.elapsed = 0;
    this.root.visible = true;
    this.draw();
    this.apply();
    return new Promise((resolve) => {
      this.done = resolve;
    });
  }

  /** Jumps to the words fading out, or ends at once if they are already going. */
  skip(): void {
    if (!this.done) {
      return;
    }
    const fadeOutAt = TIMING.blackIn + TIMING.textIn + TIMING.hold;
    this.elapsed = this.elapsed < fadeOutAt ? fadeOutAt : fadeOutAt + TIMING.textOut;
    this.apply();
  }

  close(): void {
    this.finish();
    this.root.visible = false;
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    if (this.root.visible) {
      this.draw();
      this.apply();
    }
  }

  update(deltaMS: number): void {
    if (!this.done) {
      return;
    }
    this.elapsed += deltaMS;
    this.apply();
  }

  private apply(): void {
    const { blackIn, textIn, hold, textOut } = TIMING;
    const t = this.elapsed;
    this.black.alpha = smooth(t / blackIn);
    const textStart = blackIn;
    const textEnd = blackIn + textIn + hold;
    if (t < textEnd) {
      this.words.alpha = smooth((t - textStart) / textIn);
    } else {
      this.words.alpha = 1 - smooth((t - textEnd) / textOut);
    }
    if (t >= textEnd + textOut) {
      this.black.alpha = 1;
      this.words.alpha = 0;
      this.finish();
    }
  }

  private finish(): void {
    const done = this.done;
    this.done = null;
    done?.();
  }

  private draw(): void {
    this.black.clear().rect(0, 0, this.side, this.side).fill(0x000000);
    this.words.removeChildren().forEach((child) => child.destroy());
    const center = this.side / 2;
    const title = new Text({
      text: this.title.toUpperCase(),
      anchor: 0.5,
      style: {
        fill: '#c4b2a4',
        fontFamily: GAME_FONTS.mono,
        fontWeight: '600',
        fontSize: Math.max(16, Math.round(this.side * 0.028)),
        letterSpacing: 6,
      },
    });
    title.position.set(center, center - (this.name ? this.side * 0.05 : 0));
    this.words.addChild(title);
    if (!this.name) {
      return;
    }
    const name = new Text({
      text: this.name,
      anchor: 0.5,
      style: {
        fill: '#f4ebe1',
        fontFamily: GAME_FONTS.display,
        fontWeight: '700',
        fontSize: Math.max(30, Math.round(this.side * 0.07)),
        align: 'center',
        wordWrap: true,
        wordWrapWidth: this.side * 0.82,
      },
    });
    name.position.set(center, center + this.side * 0.035);
    this.words.addChild(name);
  }
}

function smooth(value: number): number {
  const linear = Math.min(1, Math.max(0, value));
  return linear * linear * (3 - 2 * linear);
}
