import type { PopupMessage } from '../../popup/Popup';
import { TIMER_DRAIN_COLOR, TIMER_DRAIN_STEP_MS } from '../../timer/TimerConfig';
import type { LevelContext } from '../LevelScript';
import { CSS } from '../../theme/palette';
import { DAY_COINS } from '../../popup/dayReward';

/**
 * Shared pieces of the "Reboot" chapter.
 * art/scenes holds the final Iris scenes (3300x5000 sources in Assets/Iris Scenes, shipped at 1650x2500).
 * The rest of art/ is square (fit cover): the chest room and the two entities.
 * entity-1 and scenes/user-hand are only named in level.json (session 3 and 5 backgrounds).
 */
const SCENES = '/chapters/chapter-reboot/art/scenes';

export const ART = {
  /** Iris at her desk, focused. */
  study: `${SCENES}/day-neutral.webp`,
  /** Iris has noticed the player. */
  look: `${SCENES}/day-look.webp`,
  /** Iris holding the clock with her power: pushing, then at the end of her strength. */
  power: [`${SCENES}/day-power1.webp`, `${SCENES}/day-power2.webp`],
  powerNight: [`${SCENES}/night-power1.webp`, `${SCENES}/night-power2.webp`],
  /** She stood up and reaches for the screen, begging for help. */
  glass: `${SCENES}/day-approach.webp`,
  glassNight: `${SCENES}/night-approach.webp`,
  /** She has just been given the watch and holds it to her chest. */
  clockHand: `${SCENES}/night-clock-hand.webp`,
  /** Still holding the watch, she looks at the player and smiles. */
  clockSmile: `${SCENES}/night-clock-smile.webp`,
  /** Her room, with a padlocked chest against the wall. Square, fit cover. */
  chest: '/chapters/chapter-reboot/art/chest-closed.webp',
  /** The same room once the padlock is open: the lid is up. */
  chestOpen: '/chapters/chapter-reboot/art/chest-open.webp',
  /** In the doorway at night, between the player and Iris with the watch. Square. */
  entity2: '/chapters/chapter-reboot/art/entity-2.webp',
  /** The last session, after the app sits the player down: their own view of her desk. */
  userPov: `${SCENES}/user-pov.webp`,
} as const;

export const SOUND = {
  whisper: '/shared/audio/whisper.wav',
  /** Low tension bed under the entities. */
  tension: '/shared/audio/bg-tension.m4a',
  /** The app's own music, during sessions. */
  guitar: '/shared/audio/pomodoro-app.m4a',
  room: '/shared/audio/room.wav',
  /** The night (beta) house: bg_lifeless, slowed down to 0.8x (pitch and tempo). */
  night: '/shared/audio/bg-lifeless-slowed.wav',
  click: '/shared/audio/click.wav',
} as const;

/** State keys this chapter writes. */
export const KEY = {
  /** Clicks and keys during session 1, quoted back in the history log. */
  touches: 'rb.touches',
  /** Developer mode was unlocked in Diagnostics (session 3). Puts Night (beta) in the shop. */
  developer: 'rb.developer',
  /** The chest padlock was opened in session 4 (set by the lock's onSolved). */
  watch: 'rb.watch',
  /** Iris has the watch and left at the end of session 4. The menu keeps only Play (menu level.json). */
  gone: 'rb.gone',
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
 * The app notices her and takes the clock back,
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
 * and at floor she pins it and begs until the player is done.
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
    if (!this.strained && left <= STRAIN_AT) {
      this.strained = true;
      this.onStrain?.();
    }
    if (!this.pinned && remaining <= this.floor) {
      this.pinned = true;
      this.ctx.timer.freezeAt(this.floor);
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
