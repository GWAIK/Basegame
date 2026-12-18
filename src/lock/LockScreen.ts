import { Container, Graphics, Text } from 'pixi.js';
import { GAME_FONTS } from '../theme/fonts';
import { LOCK_CONFIG } from './LockConfig';
import { matchesCombination, turnWheel, type LockState } from './lockLogic';
import type { LockStore } from './LockStore';
import type { LockDef, LockSoundCue } from './types';

/** Old brass body, its dark edge, and the light catching its top. */
const BRASS = 0xa9792a;
const BRASS_DARK = 0x5e3f10;
const BRASS_LIGHT = 0xe6be6a;
/** Steel shackle. */
const STEEL = 0xaab0b6;
const STEEL_DARK = 0x555b61;
const STEEL_LIGHT = 0xe9edf0;
/** The number wheels, seen through the slot. */
const WHEEL = 0x24201c;
const DIGIT = '#efe4cc';
const DIGIT_SOLVED = '#b9e3a8';

/**
 * What the game lends a lock while it is open.
 * The lock never reaches into the game: sounds and art go through here.
 */
export interface LockSession {
  /** Names this lock across the whole game. The store keeps its wheels under it. */
  key: string;
  def: LockDef;
  playSound(cue: LockSoundCue): void;
}

/**
 * player: the close button, before solving.
 * solved: every wheel matched.
 * interrupted: the game closed the panel, such as on a scene change.
 */
export type LockCloseReason = 'player' | 'solved' | 'interrupted';

type HitId = 'close' | `up:${number}` | `down:${number}`;

interface Hit {
  id: HitId;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A brass combination padlock drawn inside the square frame, with no text on it.
 * Clicks are its only input: the top half of a wheel (or the notch above it) turns it up,
 * the bottom half (or the notch below) turns it down, and the round button leaves.
 * The wheels are kept in a LockStore, so leaving and coming back resumes them.
 * Once solved, the panel closes by itself and that lock never opens again.
 */
export class LockScreen {
  readonly root = new Container({ label: 'lock' });
  /** Fires once per lock, as the panel closes on a solved lock. */
  onSolved: ((key: string) => void) | null = null;
  /** Fires every time the panel closes, after onSolved. */
  onClose: ((key: string, reason: LockCloseReason) => void) | null = null;

  private readonly store: LockStore;
  private session: LockSession | null = null;
  private state: LockState | null = null;
  private side = 1;
  private hover: HitId | null = null;
  private readonly hits: Hit[] = [];
  /** The column of numbers inside each wheel, slid while it rolls. */
  private columns: Container[] = [];
  /** Height of one number on a wheel, in screen pixels. */
  private step = 0;
  /** Milliseconds left on each wheel's roll, and which way it rolls. */
  private pulses: number[] = [];
  private rolls: number[] = [];
  /** The shackle, lifted once the lock opens. */
  private shackle: Container | null = null;
  private shackleRise = 0;
  /** 0 shut, 1 fully sprung. */
  private lift = 0;
  /** Milliseconds before a solved panel closes. */
  private solvedHold = 0;

  constructor(store: LockStore) {
    this.store = store;
    this.root.visible = false;
    this.root.eventMode = 'none';
  }

  get isOpen(): boolean {
    return this.session !== null;
  }

  /** Opens on the saved wheels. False when that lock is solved, or another one is open. */
  open(session: LockSession): boolean {
    if (this.session || this.store.isSolved(session.key)) {
      return false;
    }
    this.session = session;
    this.state = this.store.state(session.key, session.def);
    this.pulses = session.def.combination.map(() => 0);
    this.rolls = session.def.combination.map(() => 0);
    this.solvedHold = 0;
    this.lift = 0;
    this.hover = null;
    this.root.visible = true;
    play(session, session.def.sounds.open);
    this.draw();
    return true;
  }

  /** Closes from outside, such as a scene change. The wheels stay where they are. */
  close(): void {
    this.finish('interrupted');
  }

  resize(side: number): void {
    this.side = Math.max(1, side);
    if (this.session) {
      this.draw();
    }
  }

  update(deltaMS: number): void {
    if (!this.session) {
      return;
    }
    for (let wheel = 0; wheel < this.pulses.length; wheel += 1) {
      this.pulses[wheel] = Math.max(0, (this.pulses[wheel] ?? 0) - deltaMS);
    }
    if (this.state?.solved) {
      this.lift = Math.min(1, this.lift + deltaMS / LOCK_CONFIG.springMs);
    }
    this.applyMotion();
    if (this.state?.solved) {
      this.solvedHold -= deltaMS;
      if (this.solvedHold <= 0) {
        this.finish('solved');
      }
    }
  }

  /** Screen point inside the frame. True over something clickable. */
  hoverAt(x: number, y: number): boolean {
    const next = this.hitAt(x, y);
    if (next !== this.hover) {
      this.hover = next;
      this.draw();
    }
    return next !== null;
  }

  pointerDown(x: number, y: number): void {
    const session = this.session;
    const state = this.state;
    const id = this.hitAt(x, y);
    if (!session || !state || !id) {
      return;
    }
    if (id === 'close') {
      this.finish(state.solved ? 'solved' : 'player');
      return;
    }

    const [kind, index] = id.split(':');
    const wheel = Number(index);
    if (!turnWheel(session.def, state, wheel, kind === 'down' ? -1 : 1)) {
      return;
    }
    this.pulses[wheel] = LOCK_CONFIG.pulseMs;
    this.rolls[wheel] = kind === 'down' ? -1 : 1;
    play(session, session.def.sounds.change);
    if (matchesCombination(session.def, state)) {
      state.solved = true;
      this.solvedHold = LOCK_CONFIG.solveHoldMs;
      this.hover = null;
      play(session, session.def.sounds.solve);
    }
    this.draw();
  }

  private finish(reason: LockCloseReason): void {
    const session = this.session;
    if (!session) {
      return;
    }
    const solved = this.state?.solved === true;
    this.session = null;
    this.state = null;
    this.hover = null;
    this.clear();
    this.root.visible = false;
    if (reason === 'player') {
      play(session, session.def.sounds.close);
    }
    if (solved) {
      this.onSolved?.(session.key);
    }
    this.onClose?.(session.key, reason);
  }

  private hitAt(x: number, y: number): HitId | null {
    for (const hit of this.hits) {
      if (x >= hit.x && x <= hit.x + hit.width && y >= hit.y && y <= hit.y + hit.height) {
        return hit.id;
      }
    }
    return null;
  }

  private clear(): void {
    this.hits.length = 0;
    this.columns = [];
    this.shackle = null;
    this.root.removeChildren().forEach((child) => child.destroy({ children: true }));
  }

  private draw(): void {
    this.clear();
    const session = this.session;
    const state = this.state;
    if (!session || !state) {
      return;
    }
    const def = session.def;
    const side = this.side;
    const solved = state.solved;

    const dim = new Graphics();
    dim.rect(0, 0, side, side).fill({ color: 0x000000, alpha: 0.62 });
    this.root.addChild(dim);

    const count = def.combination.length;
    const width = Math.max(180, Math.min(LOCK_CONFIG.maxWidth, side * 0.6, side * 0.13 * count + side * 0.1));
    const height = width * LOCK_CONFIG.aspect;
    const shackleHeight = width * 0.5;
    const x = (side - width) / 2;
    const y = (side - height) / 2 + shackleHeight * 0.32;

    // The shackle goes first: its legs disappear into the body.
    this.drawShackle(side / 2, y, width, shackleHeight);
    this.drawBody(x, y, width, height);

    const gap = width * 0.03;
    const wheelWidth = Math.min(width * 0.17, (width * 0.8 - gap * (count + 1)) / count);
    const wheelHeight = height * 0.5;
    const slotWidth = wheelWidth * count + gap * (count + 1);
    const slotX = side / 2 - slotWidth / 2;
    const slotY = y + height * 0.5 - wheelHeight / 2;
    const notch = height * 0.13;
    this.drawSlot(slotX, slotY, slotWidth, wheelHeight, gap);
    for (let wheel = 0; wheel < count; wheel += 1) {
      const wheelX = slotX + gap + wheel * (wheelWidth + gap);
      this.drawWheel(def, state, wheel, wheelX, slotY, wheelWidth, wheelHeight, solved);
      this.drawNotch(`up:${wheel}`, wheelX + wheelWidth / 2, slotY - notch * 0.55, notch * 0.42, -1, solved);
      this.drawNotch(`down:${wheel}`, wheelX + wheelWidth / 2, slotY + wheelHeight + notch * 0.55, notch * 0.42, 1, solved);
      if (!solved) {
        this.hits.push({ id: `up:${wheel}`, x: wheelX, y: slotY - notch, width: wheelWidth, height: wheelHeight / 2 + notch });
        this.hits.push({ id: `down:${wheel}`, x: wheelX, y: slotY + wheelHeight / 2, width: wheelWidth, height: wheelHeight / 2 + notch });
      }
    }

    this.drawClose(side);
    this.applyMotion();
  }

  /** A thick steel U. Its rise is set in applyMotion. */
  private drawShackle(centerX: number, bodyTop: number, width: number, height: number): void {
    const shackle = new Container();
    const thickness = width * 0.1;
    const span = width * 0.56;
    const radius = span / 2;
    const legTop = bodyTop - height + radius;
    const legBottom = bodyTop + thickness;
    const path = (g: Graphics, offset: number) => g
      .moveTo(centerX - radius + offset, legBottom)
      .lineTo(centerX - radius + offset, legTop)
      .arc(centerX, legTop, radius - offset, Math.PI, 0)
      .lineTo(centerX + radius - offset, legBottom);
    const metal = new Graphics();
    path(metal, 0).stroke({ color: STEEL_DARK, width: thickness + 4, cap: 'butt', join: 'round' });
    path(metal, 0).stroke({ color: STEEL, width: thickness, cap: 'butt', join: 'round' });
    // A cold highlight along the outer curve.
    path(metal, -thickness * 0.22).stroke({ color: STEEL_LIGHT, width: thickness * 0.16, alpha: 0.8, cap: 'butt', join: 'round' });
    shackle.addChild(metal);
    this.root.addChild(shackle);
    this.shackle = shackle;
    this.shackleRise = height * 0.28;
  }

  /** The brass block, worn darker at the edges. */
  private drawBody(x: number, y: number, width: number, height: number): void {
    const radius = width * 0.09;
    const body = new Graphics();
    body.roundRect(x + 4, y + 8, width, height, radius).fill({ color: 0x000000, alpha: 0.45 });
    body.roundRect(x, y, width, height, radius).fill({ color: BRASS }).stroke({ color: BRASS_DARK, width: 3 });
    // Light on the top face, shade towards the bottom.
    body.roundRect(x + 5, y + 4, width - 10, height * 0.22, radius * 0.8).fill({ color: BRASS_LIGHT, alpha: 0.38 });
    body.roundRect(x + 6, y + height * 0.72, width - 12, height * 0.24, radius * 0.7).fill({ color: BRASS_DARK, alpha: 0.28 });
    body.rect(x + radius, y + 3, width - radius * 2, 2).fill({ color: 0xfff1c9, alpha: 0.6 });
    // Two rivets low on the face.
    for (const fx of [0.1, 0.9]) {
      const cx = x + width * fx;
      const cy = y + height * 0.84;
      const r = width * 0.018;
      body.circle(cx, cy, r).fill({ color: BRASS_DARK });
      body.circle(cx - r * 0.25, cy - r * 0.25, r * 0.55).fill({ color: BRASS_LIGHT, alpha: 0.8 });
    }
    this.root.addChild(body);
  }

  /** The dark cut in the brass the wheels sit in, with a mark on each side at the reading line. */
  private drawSlot(x: number, y: number, width: number, height: number, gap: number): void {
    const slot = new Graphics();
    slot.roundRect(x - 3, y - 3, width + 6, height + 6, gap).fill({ color: BRASS_DARK });
    slot.roundRect(x, y, width, height, gap * 0.8).fill({ color: 0x0d0b09 });
    const mark = gap * 0.9;
    const mid = y + height / 2;
    slot.poly([x - mark * 1.6, mid - mark, x - mark * 0.4, mid, x - mark * 1.6, mid + mark]).fill({ color: BRASS_DARK });
    slot.poly([x + width + mark * 1.6, mid - mark, x + width + mark * 0.4, mid, x + width + mark * 1.6, mid + mark]).fill({ color: BRASS_DARK });
    this.root.addChild(slot);
  }

  /** One number wheel: the value in the middle, its neighbours curving away above and below. */
  private drawWheel(
    def: LockDef,
    state: LockState,
    wheel: number,
    x: number,
    y: number,
    width: number,
    height: number,
    solved: boolean,
  ): void {
    const base = new Graphics();
    base.rect(x, y, width, height).fill({ color: WHEEL });
    this.root.addChild(base);

    const step = height * 0.4;
    this.step = step;
    const column = new Container();
    const index = state.wheels[wheel] ?? 0;
    const count = def.values.length;
    // Two neighbours each way, so a roll never shows a gap.
    for (let offset = -2; offset <= 2; offset += 1) {
      const value = def.values[(((index + offset) % count) + count) % count] ?? '';
      const text = new Text({
        text: value,
        anchor: 0.5,
        style: {
          fill: solved && offset === 0 ? DIGIT_SOLVED : DIGIT,
          fontFamily: GAME_FONTS.mono,
          fontWeight: '700',
          fontSize: Math.max(12, height * 0.36),
        },
      });
      text.position.set(x + width / 2, y + height / 2 + offset * step);
      column.addChild(text);
    }
    const mask = new Graphics();
    mask.rect(x, y, width, height).fill(0xffffff);
    column.mask = mask;
    this.root.addChild(mask, column);
    this.columns[wheel] = column;

    // The curve of the drum: darker towards its top and bottom, a sheen across the middle.
    const shade = new Graphics();
    const bands = 6;
    for (let band = 0; band < bands; band += 1) {
      const alpha = 0.78 * (1 - band / bands) ** 1.4;
      const bandHeight = (height * 0.36) / bands;
      shade.rect(x, y + band * bandHeight, width, bandHeight).fill({ color: 0x000000, alpha });
      shade.rect(x, y + height - (band + 1) * bandHeight, width, bandHeight).fill({ color: 0x000000, alpha });
    }
    shade.rect(x, y + height * 0.47, width, height * 0.06).fill({ color: 0xffffff, alpha: 0.05 });
    // Knurled edges, like the grip on a real wheel.
    for (let ridge = 0; ridge < 14; ridge += 1) {
      const ry = y + (height / 14) * (ridge + 0.5);
      shade.rect(x, ry, width * 0.06, 1.2).fill({ color: 0xffffff, alpha: 0.12 });
      shade.rect(x + width * 0.94, ry, width * 0.06, 1.2).fill({ color: 0xffffff, alpha: 0.12 });
    }
    const hot = !solved && (this.hover === `up:${wheel}` || this.hover === `down:${wheel}`);
    if (hot) {
      shade.rect(x, y, width, height).fill({ color: BRASS_LIGHT, alpha: 0.08 });
    }
    this.root.addChild(shade);
  }

  /** A small notch stamped in the brass above or below a wheel. pointsDown is -1 up, 1 down. */
  private drawNotch(id: HitId, cx: number, cy: number, half: number, pointsDown: -1 | 1, solved: boolean): void {
    const hot = !solved && this.hover === id;
    const notch = new Graphics();
    const points = (dy: number) => [
      cx - half, cy - half * 0.55 * pointsDown + dy,
      cx + half, cy - half * 0.55 * pointsDown + dy,
      cx, cy + half * 0.55 * pointsDown + dy,
    ];
    // Stamped: a light edge under a dark cut.
    notch.poly(points(1.5)).fill({ color: BRASS_LIGHT, alpha: 0.7 });
    notch.poly(points(0)).fill({ color: hot ? 0xfff1c9 : BRASS_DARK });
    notch.alpha = solved ? 0.4 : 1;
    this.root.addChild(notch);
  }

  /** A round dark button with a cross, in the frame's top-left corner (the clock owns the right). */
  private drawClose(side: number): void {
    const size = Math.max(30, side * 0.055);
    const x = side * 0.04;
    const y = side * 0.04;
    const hot = this.hover === 'close';
    const close = new Graphics();
    const r = size / 2;
    close.circle(x + r, y + r, r).fill({ color: hot ? 0x3a342e : 0x1c1916, alpha: 0.92 }).stroke({ color: 0xffffff, width: 1.5, alpha: hot ? 0.7 : 0.35 });
    const arm = size * 0.2;
    close
      .moveTo(x + r - arm, y + r - arm)
      .lineTo(x + r + arm, y + r + arm)
      .moveTo(x + r + arm, y + r - arm)
      .lineTo(x + r - arm, y + r + arm)
      .stroke({ color: 0xffffff, width: 2.5, cap: 'round', alpha: hot ? 1 : 0.8 });
    this.root.addChild(close);
    this.hits.push({ id: 'close', x, y, width: size, height: size });
  }

  /** Rolls the wheels that just turned and springs the shackle open. */
  private applyMotion(): void {
    this.columns.forEach((column, wheel) => {
      const left = (this.pulses[wheel] ?? 0) / LOCK_CONFIG.pulseMs;
      // Ease out: fast at first, settling on the reading line.
      column.y = (this.rolls[wheel] ?? 0) * this.step * left * left;
    });
    if (this.shackle) {
      const t = this.lift;
      const ease = 1 - (1 - t) ** 3;
      this.shackle.y = -this.shackleRise * ease;
    }
  }
}

function play(session: LockSession, cue: LockSoundCue | null): void {
  if (cue && cue.volume > 0) {
    session.playSound(cue);
  }
}
