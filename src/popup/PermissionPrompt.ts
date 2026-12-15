import { BlurFilter, Container, Graphics, Text } from 'pixi.js';

export type PermissionAnswer = 'allow' | 'deny';

export interface PermissionRequest {
  /** Bold title, as the phone writes it: "App" Would Like to Access the Camera. */
  title: string;
  /**
   * The app's reason, the purpose string under the title.
   * Words inside <g>…</g> are bold and glitch, as if something else were writing them.
   */
  message: string;
  deny?: string;
  allow?: string;
  /**
   * The alert will not take no for an answer: clicking the deny button glitches its label
   * into the allow label, and only a second click (now on "Allow") closes the alert.
   */
  refuseDeny?: boolean;
}

/**
 * The phone's own permission alert, not the app's. It copies the iOS system alert
 * (light mode): 270pt wide, 14pt corners, frosted grey, hairlines, two blue buttons side by side.
 * It is the operating system speaking, so it ignores the game's paper look and its yellow rule.
 * Sizes are in iOS points and scaled so the frame is as wide as a 390pt phone screen.
 */
export class PermissionPrompt {
  readonly root = new Container({ label: 'permission-prompt' });

  private side = 1;
  private request: PermissionRequest | null = null;
  private resolve: ((answer: PermissionAnswer) => void) | null = null;
  private hover: PermissionAnswer | null = null;
  private pressed: PermissionAnswer | null = null;
  private buttons: { answer: PermissionAnswer; x: number; y: number; width: number; height: number }[] = [];
  private elapsed = 0;
  /** The message, then its red and cyan ghosts that only show the glitching words. */
  private messageTexts: Text[] = [];
  private messageBase = { x: 0, y: 0 };
  private nextBurst = 900;
  private burstLeft = 0;
  /** The deny button has turned into a second Allow. */
  private denyFlipped = false;
  /** Milliseconds left in the glitch that turns the deny label into the allow one. */
  private flipLeft = 0;
  /** The deny label, then its red and cyan ghosts for the flip. */
  private denyTexts: Text[] = [];
  private denyBase = { x: 0, y: 0 };
  private card: Container | null = null;
  private dim: Graphics | null = null;

  constructor() {
    this.root.visible = false;
  }

  get isOpen(): boolean {
    return this.request !== null;
  }

  ask(request: PermissionRequest): Promise<PermissionAnswer> {
    this.request = request;
    this.hover = null;
    this.pressed = null;
    this.elapsed = 0;
    this.denyFlipped = false;
    this.flipLeft = 0;
    this.root.visible = true;
    this.draw();
    return new Promise((resolve) => {
      this.resolve = resolve;
    });
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    if (this.request) {
      this.draw();
    }
  }

  /** The alert pops in: a quick fade and a small zoom from 1.15 to 1, as iOS does. */
  update(deltaMS: number): void {
    if (!this.request || !this.card || !this.dim) {
      return;
    }
    this.elapsed += deltaMS;
    const t = Math.min(1, this.elapsed / 260);
    const eased = 1 - (1 - t) ** 3;
    this.card.alpha = eased;
    this.card.scale.set(this.cardScale * (1.15 - 0.15 * eased));
    this.dim.alpha = eased;
    this.glitch(deltaMS);
    this.flip(deltaMS);
  }

  /**
   * Short bursts every second or two: the bold words lose letters, and a red and a cyan
   * copy of them tear sideways. Between bursts the alert looks perfectly normal.
   */
  private glitch(deltaMS: number): void {
    const [main, red, cyan] = this.messageTexts;
    const source = this.request?.message ?? '';
    if (!main || !red || !cyan || !source.includes('<g>')) {
      return;
    }
    if (this.burstLeft > 0) {
      this.burstLeft -= deltaMS;
      const text = corrupt(source);
      for (const piece of this.messageTexts) {
        piece.text = text;
      }
      const jitter = () => (Math.random() - 0.5) * 5;
      main.position.set(this.messageBase.x + jitter() * 0.3, this.messageBase.y);
      red.position.set(this.messageBase.x + jitter() - 1.5, this.messageBase.y + jitter() * 0.3);
      cyan.position.set(this.messageBase.x + jitter() + 1.5, this.messageBase.y + jitter() * 0.3);
      red.visible = true;
      cyan.visible = true;
      if (this.burstLeft <= 0) {
        this.nextBurst = 900 + Math.random() * 1600;
        for (const piece of this.messageTexts) {
          piece.text = source;
          piece.position.set(this.messageBase.x, this.messageBase.y);
        }
        red.visible = false;
        cyan.visible = false;
      }
      return;
    }
    this.nextBurst -= deltaMS;
    if (this.nextBurst <= 0) {
      this.burstLeft = 120 + Math.random() * 220;
    }
  }

  hoverAt(x: number, y: number): boolean {
    const hit = this.hitAt(x, y);
    if (hit !== this.hover) {
      this.hover = hit;
      this.draw();
    }
    return hit !== null;
  }

  pointerDown(x: number, y: number): void {
    const hit = this.hitAt(x, y);
    if (!hit || this.flipLeft > 0) {
      return;
    }
    if (hit === 'deny' && this.request?.refuseDeny && !this.denyFlipped) {
      this.startFlip();
      return;
    }
    if (hit === 'deny' && this.denyFlipped) {
      // It says Allow now, and it means it.
      this.pressed = hit;
      this.draw();
      window.setTimeout(() => this.answer('allow'), 120);
      return;
    }
    this.pressed = hit;
    this.draw();
    // Let the grey press show for a beat before the alert goes away.
    window.setTimeout(() => this.answer(hit), 120);
  }

  /** Enter picks the preferred button (Allow), Escape the cancel one. */
  keyDown(code: string): boolean {
    if (code === 'Enter' || code === 'Space') {
      this.answer('allow');
      return true;
    }
    if (code === 'Escape') {
      if (this.flipLeft > 0) {
        return true;
      }
      if (this.request?.refuseDeny && !this.denyFlipped) {
        this.startFlip();
      } else {
        this.answer(this.denyFlipped ? 'allow' : 'deny');
      }
      return true;
    }
    return false;
  }

  private startFlip(): void {
    this.flipLeft = FLIP_MS;
    this.hover = null;
    this.draw();
  }

  /** "Don't Allow" tears apart, letters fall to noise, and "Allow" is what is left. */
  private flip(deltaMS: number): void {
    if (this.flipLeft <= 0) {
      return;
    }
    const [main, red, cyan] = this.denyTexts;
    this.flipLeft -= deltaMS;
    if (!main || !red || !cyan) {
      return;
    }
    if (this.flipLeft <= 0) {
      this.denyFlipped = true;
      this.draw();
      return;
    }
    const from = this.request?.deny ?? 'Don’t Allow';
    const to = this.request?.allow ?? 'Allow';
    const progress = 1 - this.flipLeft / FLIP_MS;
    const text = morph(from, to, progress);
    const jitter = () => (Math.random() - 0.5) * 6;
    for (const piece of this.denyTexts) {
      piece.text = text;
    }
    main.position.set(this.denyBase.x + jitter() * 0.4, this.denyBase.y + jitter() * 0.2);
    red.position.set(this.denyBase.x + jitter() - 2, this.denyBase.y + jitter() * 0.4);
    cyan.position.set(this.denyBase.x + jitter() + 2, this.denyBase.y + jitter() * 0.4);
    red.visible = Math.random() > 0.2;
    cyan.visible = Math.random() > 0.2;
  }

  private answer(answer: PermissionAnswer): void {
    if (!this.request) {
      return;
    }
    const resolve = this.resolve;
    this.request = null;
    this.resolve = null;
    this.buttons = [];
    this.root.visible = false;
    this.root.removeChildren().forEach((child) => child.destroy({ children: true }));
    this.card = null;
    this.dim = null;
    resolve?.(answer);
  }

  private hitAt(x: number, y: number): PermissionAnswer | null {
    for (const button of this.buttons) {
      if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
        return button.answer;
      }
    }
    return null;
  }

  private get cardScale(): number {
    return this.side / PHONE_WIDTH;
  }

  private draw(): void {
    const request = this.request;
    if (!request) {
      return;
    }
    this.root.removeChildren().forEach((child) => child.destroy({ children: true }));
    this.buttons = [];

    const dim = new Graphics();
    dim.rect(0, 0, this.side, this.side).fill({ color: 0x000000, alpha: 0.2 });
    this.root.addChild(dim);
    this.dim = dim;

    const card = new Container();
    const textWidth = WIDTH - PAD_X * 2;
    const title = new Text({
      text: request.title,
      style: {
        fill: '#000000',
        fontFamily: SYSTEM_FONT,
        fontWeight: '600',
        fontSize: 17,
        lineHeight: 22,
        letterSpacing: -0.4,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: textWidth,
      },
      resolution: 3,
    });
    title.anchor.set(0.5, 0);
    title.position.set(WIDTH / 2, 19);
    // Three copies laid out alike: the real one, then two ghosts whose plain words are
    // invisible, so only the glitching words show, in red and in cyan.
    const messageText = (plain: string, glitch: string, alpha: number) =>
      new Text({
        text: request.message,
        style: {
          fill: plain,
          fontFamily: SYSTEM_FONT,
          fontWeight: '400',
          fontSize: 13,
          lineHeight: 18,
          letterSpacing: -0.08,
          align: 'center',
          wordWrap: true,
          wordWrapWidth: textWidth,
          tagStyles: { g: { fontWeight: '700', fill: glitch } },
        },
        resolution: 3,
        alpha,
      });
    const message = messageText('#000000', '#000000', 1);
    const red = messageText('rgba(0,0,0,0)', '#ff1744', 0.85);
    const cyan = messageText('rgba(0,0,0,0)', '#00c8ff', 0.85);
    this.messageBase = { x: WIDTH / 2, y: title.y + title.height + 8 };
    for (const piece of [message, red, cyan]) {
      piece.anchor.set(0.5, 0);
      piece.position.set(this.messageBase.x, this.messageBase.y);
    }
    red.visible = false;
    cyan.visible = false;
    this.messageTexts = [message, red, cyan];
    const bodyHeight = message.y + message.height + 19;
    const height = bodyHeight + BUTTON_HEIGHT;

    // Frosted plate: a blurred grey with the scene faintly showing through.
    const frost = new Graphics();
    frost.roundRect(0, 0, WIDTH, height, RADIUS).fill({ color: 0xf2f2f7, alpha: 0.985 });
    const shade = new Graphics();
    shade.roundRect(0, 0, WIDTH, height, RADIUS).fill({ color: 0x000000, alpha: 0.12 });
    shade.filters = [new BlurFilter({ strength: 12, quality: 3 })];
    shade.position.set(0, 2);
    card.addChild(shade, frost);

    // Pressed or hovered button: the grey highlight fills its half, clipped by the rounded corner.
    const lit = this.pressed ?? this.hover;
    if (lit) {
      const half = WIDTH / 2;
      const x = lit === 'deny' ? 0 : half;
      const highlight = new Graphics();
      highlight.rect(x, bodyHeight, half, BUTTON_HEIGHT).fill({ color: 0x000000, alpha: this.pressed ? 0.1 : 0.05 });
      const mask = new Graphics().roundRect(0, 0, WIDTH, height, RADIUS).fill(0xffffff);
      highlight.mask = mask;
      card.addChild(highlight, mask);
    }

    const lines = new Graphics();
    lines.rect(0, bodyHeight, WIDTH, HAIRLINE).fill({ color: SEPARATOR, alpha: SEPARATOR_ALPHA });
    lines.rect(WIDTH / 2 - HAIRLINE / 2, bodyHeight, HAIRLINE, BUTTON_HEIGHT).fill({ color: SEPARATOR, alpha: SEPARATOR_ALPHA });
    card.addChild(lines, title, red, cyan, message);

    const denyText = this.denyFlipped ? (request.allow ?? 'Allow') : (request.deny ?? 'Don’t Allow');
    const deny = buttonLabel(denyText, '400');
    const denyRed = buttonLabel(denyText, '400', '#ff1744');
    const denyCyan = buttonLabel(denyText, '400', '#00c8ff');
    const allow = buttonLabel(request.allow ?? 'Allow', '600');
    this.denyBase = { x: WIDTH / 4, y: bodyHeight + BUTTON_HEIGHT / 2 };
    for (const piece of [deny, denyRed, denyCyan]) {
      piece.position.set(this.denyBase.x, this.denyBase.y);
    }
    denyRed.alpha = 0.85;
    denyCyan.alpha = 0.85;
    denyRed.visible = false;
    denyCyan.visible = false;
    this.denyTexts = [deny, denyRed, denyCyan];
    allow.position.set((WIDTH * 3) / 4, bodyHeight + BUTTON_HEIGHT / 2);
    card.addChild(denyRed, denyCyan, deny, allow);

    const scale = this.cardScale;
    card.pivot.set(WIDTH / 2, height / 2);
    card.position.set(this.side / 2, this.side / 2);
    card.scale.set(scale);
    this.root.addChild(card);
    this.card = card;
    this.update(0);

    const left = this.side / 2 - (WIDTH / 2) * scale;
    const top = this.side / 2 - (height / 2) * scale;
    const buttonY = top + bodyHeight * scale;
    const buttonWidth = (WIDTH / 2) * scale;
    this.buttons.push(
      { answer: 'deny', x: left, y: buttonY, width: buttonWidth, height: BUTTON_HEIGHT * scale },
      { answer: 'allow', x: left + buttonWidth, y: buttonY, width: buttonWidth, height: BUTTON_HEIGHT * scale },
    );
  }
}

/** The phone screen the frame stands for, in iOS points. */
const PHONE_WIDTH = 390;
const WIDTH = 270;
const RADIUS = 14;
const PAD_X = 16;
const BUTTON_HEIGHT = 44;
const HAIRLINE = 0.5;
const SEPARATOR = 0x3c3c43;
const SEPARATOR_ALPHA = 0.29;
const SYSTEM_BLUE = '#007aff';
const SYSTEM_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif';

// No < or >: they would open a tag.
const NOISE = '#%&/\\_*01░▒';

/** Swaps a few letters inside <g>…</g> for noise. The rest of the message is untouched. */
function corrupt(message: string): string {
  return message.replace(/<g>([\s\S]*?)<\/g>/g, (_whole, words: string) => {
    const letters = [...words];
    const count = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i += 1) {
      const at = Math.floor(Math.random() * letters.length);
      if (letters[at] !== ' ') {
        letters[at] = NOISE[Math.floor(Math.random() * NOISE.length)];
      }
    }
    return `<g>${letters.join('')}</g>`;
  });
}

const FLIP_MS = 700;

/** Halfway text between two labels: letters of the old one drop out to noise, the new one shows through. */
function morph(from: string, to: string, progress: number): string {
  const source = progress < 0.6 ? from : to;
  const noise = progress < 0.6 ? progress / 0.6 : 1 - (progress - 0.6) / 0.4;
  return [...source]
    .map((letter) => (letter !== ' ' && Math.random() < noise * 0.7 ? NOISE[Math.floor(Math.random() * NOISE.length)] : letter))
    .join('');
}

function buttonLabel(text: string, weight: '400' | '600', color: string = SYSTEM_BLUE): Text {
  const label = new Text({
    text,
    style: { fill: color, fontFamily: SYSTEM_FONT, fontWeight: weight, fontSize: 17, letterSpacing: -0.4 },
    resolution: 3,
  });
  label.anchor.set(0.5);
  return label;
}
