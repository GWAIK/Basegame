import type { PopupMessage } from '../../popup/Popup';
import { TIMER_DRAIN_COLOR, TIMER_DRAIN_STEP_MS } from '../../timer/TimerConfig';
import type { LevelContext } from '../LevelScript';
import { CSS } from '../../theme/palette';
import { DAY_COINS } from '../../popup/dayReward';

/**
 * Shared pieces of the "Reboot" chapter.
 * art/scenes holds the final Iris scenes (3300x5000 sources in Assets/Iris Scenes, shipped at 1650x2500).
 * The rest of art/ is still temporary: swap the files, keep the names.
 */
const SCENES = '/chapters/chapter-reboot/art/scenes';

export const ART = {
  /** Iris at her desk, focused. */
  study: `${SCENES}/day-neutral.webp`,
  /** Iris has noticed the player. */
  look: `${SCENES}/day-look.webp`,
  lookNight: `${SCENES}/night-look.webp`,
  /** Iris holding the clock with her power, two frames. Not used yet. */
  power: [`${SCENES}/day-power1.webp`, `${SCENES}/day-power2.webp`],
  powerNight: [`${SCENES}/night-power1.webp`, `${SCENES}/night-power2.webp`],
  /** Close-up of the note on her palm. Square, fit cover. */
  hand: '/chapters/chapter-reboot/art/iris-hand.webp',
  /** She stood up and reaches for the screen, begging for help. */
  glass: `${SCENES}/day-approach.webp`,
  glassNight: `${SCENES}/night-approach.webp`,
  /** She has just been given Grandma's watch and holds it to her chest. */
  clockHand: `${SCENES}/night-clock-hand.webp`,
  /** Still holding the watch, she looks at the player and smiles. */
  clockSmile: `${SCENES}/night-clock-smile.webp`,
  /** Her room, with Grandma's padlocked chest against the wall. Square, fit cover. */
  chest: '/chapters/chapter-reboot/art/chest-closed.webp',
  /** The same room once the padlock is open: the lid is up. */
  chestOpen: '/chapters/chapter-reboot/art/chest-open.webp',
  nightStudy: `${SCENES}/night-neutral.webp`,
  nightEmpty: '/chapters/chapter-reboot/art/night-empty.webp',
} as const;

export const SOUND = {
  glitch: '/shared/audio/glitch.mp3',
  whisper: '/shared/audio/whisper.wav',
  riseup: '/shared/audio/riseup.mp3',
  guitar: '/shared/audio/bg_chill_guitar.wav',
  room: '/shared/audio/room.wav',
  click: '/shared/audio/click.wav',
} as const;

/** State keys this chapter writes. */
export const KEY = {
  /** Clicks and keys during session 1, quoted back in the history log. */
  touches: 'rb.touches',
  /** Diagnostics were opened in session 4. */
  diagnostics: 'rb.diagnostics',
  /** The chest padlock was opened in session 5 (set by the lock's onSolved). */
  watch: 'rb.watch',
  /** Failed releases in session 6. */
  tries: 'rb.tries',
  /** "released" once Iris is out. */
  ending: 'rb.ending',
  /** Prefix of the menu notes Iris leaves, one per day. */
  menuNote: 'rb.menu-note',
  /** The Pomodoro intro card was shown on the first menu. */
  intro: 'rb.intro',
} as const;

/** The clock glows this color while it can be tapped: the clickable yellow. */
export const CLOCK_HINT = CSS.action;

/** The clock in the top-right corner, with room to miss a little. */
export function onClock(ctx: LevelContext, x: number, y: number): boolean {
  return x > ctx.frameSide * 0.62 && y < ctx.frameSide * 0.2;
}

/**
 * The app notices her and takes the clock back: the gauge goes,
 * and the clock runs down at full speed to end the session.
 */
export function clockRunsOut(ctx: LevelContext): void {
  ctx.fx.setHold(null);
  ctx.timer.setStep(null);
  ctx.timer.drainToZero(TIMER_DRAIN_COLOR, TIMER_DRAIN_STEP_MS);
}

/** Grip fraction under which Iris visibly struggles. */
const STRAIN_AT = 0.4;

/**
 * Iris holding the clock with nothing but herself: it ticks slowly,
 * the gauge follows the seconds, and at floor she pins it and begs until the player is done.
 * Drive it from timerChange().
 */
export class WeakHold {
  private from = 60;
  private active = false;
  private pinned = false;
  private strained = false;

  /**
   * onStrain runs once, when her grip falls under STRAIN_AT: the moment to show her struggling.
   */
  constructor(
    private readonly ctx: LevelContext,
    private readonly floor: number,
    private readonly stepMS: number,
    private readonly onPinned: () => void,
    private readonly onStrain?: () => void,
  ) {}

  start(): void {
    this.from = Math.max(this.floor + 1, this.ctx.timer.seconds);
    this.active = true;
    this.pinned = false;
    this.strained = false;
    this.ctx.timer.setStep(this.stepMS);
    this.ctx.timer.resume();
    this.ctx.fx.setHold(1);
  }

  stop(): void {
    this.active = false;
  }

  get isPinned(): boolean {
    return this.pinned;
  }

  timerChange(remaining: number): void {
    if (!this.active) {
      return;
    }
    const left = Math.max(0.04, (remaining - this.floor) / (this.from - this.floor));
    this.ctx.fx.setHold(left);
    if (!this.strained && left <= STRAIN_AT) {
      this.strained = true;
      this.onStrain?.();
    }
    if (!this.pinned && remaining <= this.floor) {
      this.pinned = true;
      this.ctx.timer.freezeAt(this.floor);
      this.ctx.fx.setHold(0.04);
      this.ctx.shake(4, 200);
      this.onPinned();
    }
  }
}

/** Keys that are not the player reaching for anything. */
const IGNORED_KEYS = new Set([
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight',
  'CapsLock', 'F6',
]);

export function isTouchKey(code: string): boolean {
  return !IGNORED_KEYS.has(code);
}

/**
 * Waits that follow the game clock, so a pause also pauses the story.
 * Drive it from the script's update().
 */
export class Beats {
  private readonly waiting = new Set<{ left: number; done: () => void }>();

  update(deltaMS: number): void {
    for (const entry of [...this.waiting]) {
      entry.left -= deltaMS;
      if (entry.left <= 0) {
        this.waiting.delete(entry);
        entry.done();
      }
    }
  }

  sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.waiting.add({ left: ms, done: resolve });
    });
  }

  after(ms: number, run: () => void): void {
    this.waiting.add({ left: ms, done: run });
  }

  clear(): void {
    this.waiting.clear();
  }
}

/** Swaps the background for a moment, then puts the other one back. */
export async function flicker(ctx: LevelContext, beats: Beats, path: string, back: string, ms: number): Promise<void> {
  const scene = ctx.scene;
  if (!scene) {
    return;
  }
  await scene.replaceBackground(path);
  await beats.sleep(ms);
  if (ctx.isHere()) {
    await ctx.scene?.replaceBackground(back);
  }
}

/** The report card the app shows on the menu after a session: coins, and at most one line. */
export function sessionReport(options: { note?: string; unlockedShop?: boolean }): PopupMessage {
  return {
    title: 'Session complete',
    reward: `+${DAY_COINS} coins`,
    text: options.unlockedShop
      ? 'The shop is now open! Spend your coins there on items for you and Iris. Some of them unlock new sessions.'
      : '',
    footer: options.note,
    confirm: 'Continue',
  };
}
