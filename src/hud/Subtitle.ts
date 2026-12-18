import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { CSS, RADIUS } from '../theme/palette';

const FADE_IN_MS = 220;
const FADE_OUT_MS = 420;
/** Frame side the sizes below were picked for. */
const BASE_SIDE = 900;
const NAME_SIZE = 24;
const TEXT_SIZE = 20;
const WIDTH = 640;
const BOTTOM = 54;

/**
 * A spoken line at the bottom of the frame: name, red rule, words on a soft dark plate. No click.
 * It does not wait and it does not stop the clock. A new line takes the place of the old one.
 */
export class Subtitle {
  readonly root = new Container({ label: 'subtitle' });

  private readonly speaker: Text;
  private readonly rule = new Graphics();
  private readonly plate = new Graphics();
  private readonly body: Text;
  private holdMs = 0;
  private elapsed = 0;
  private showing = false;
  private side = BASE_SIDE;

  constructor() {
    this.root.eventMode = 'none';
    this.root.visible = false;
    const shadow = { color: '#000000', alpha: 0.85, blur: 6, distance: 2, angle: Math.PI / 2 };
    this.speaker = new Text({
      text: '',
      style: {
        fill: CSS.speaker,
        fontFamily: GAME_FONTS.display,
        fontStyle: 'italic',
        fontWeight: '700',
        fontSize: NAME_SIZE,
        dropShadow: shadow,
      },
    });
    this.body = new Text({
      text: '',
      style: {
        fill: '#ffffff',
        fontFamily: GAME_FONTS.cozy,
        fontWeight: '600',
        fontSize: TEXT_SIZE,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: WIDTH,
        lineHeight: TEXT_SIZE * 1.3,
        dropShadow: shadow,
      },
    });
    this.speaker.anchor.set(0.5, 0);
    this.body.anchor.set(0.5, 0);
    this.root.addChild(this.plate, this.speaker, this.rule, this.body);
  }

  /** Holds about as long as it takes to read, unless holdMs says otherwise. */
  say(speaker: string, text: string, holdMs?: number): void {
    this.speaker.text = speaker.toLocaleUpperCase('en-US');
    this.body.text = text;
    this.holdMs = holdMs ?? Math.max(3000, 1400 + text.length * 60);
    // A line that replaces another one does not fade in again.
    this.elapsed = this.showing ? FADE_IN_MS : 0;
    this.showing = true;
    this.root.visible = true;
    this.layout();
    this.update(0);
  }

  clear(): void {
    this.showing = false;
    this.root.visible = false;
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    if (this.showing) {
      this.layout();
    }
  }

  update(deltaMS: number): void {
    if (!this.showing) {
      return;
    }
    this.elapsed += deltaMS;
    const t = this.elapsed;
    if (t < FADE_IN_MS) {
      this.root.alpha = t / FADE_IN_MS;
    } else if (t < FADE_IN_MS + this.holdMs) {
      this.root.alpha = 1;
    } else if (t < FADE_IN_MS + this.holdMs + FADE_OUT_MS) {
      this.root.alpha = 1 - (t - FADE_IN_MS - this.holdMs) / FADE_OUT_MS;
    } else {
      this.clear();
    }
  }

  private layout(): void {
    const scale = this.side / BASE_SIDE;
    const ruleLength = 120;
    this.speaker.position.set(0, 0);
    this.rule.clear();
    const ruleY = this.speaker.height + 6;
    this.rule.rect(-ruleLength / 2, ruleY, ruleLength, 2).fill({ color: 0xe10600 });
    this.body.position.set(0, ruleY + 10);
    const height = this.body.y + this.body.height;
    // Soft dark plate so the white words read on a bright room.
    const plateWidth = Math.max(this.body.width, this.speaker.width, ruleLength) + 56;
    this.plate.clear();
    this.plate.roundRect(-plateWidth / 2, -14, plateWidth, height + 28, RADIUS).fill({ color: 0x0d0907, alpha: 0.58 });
    this.root.scale.set(scale);
    this.root.position.set(this.side / 2, this.side - (BOTTOM + height) * scale);
  }
}
