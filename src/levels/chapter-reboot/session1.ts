import type { PopupMessage } from '../../popup/Popup';
import type { LevelScriptFactory } from '../LevelScript';
import { TIMER_DRAIN_COLOR } from '../../timer/TimerConfig';
import { ART, Beats, flicker, isTouchKey, KEY, sessionReport } from './common';

const WELCOME_DELAY_MS = 700;
/** The second when Iris flickers for everyone, touch or no touch. */
const FLICKER_AT = 21;
/** The clock never races below this, so the session still ends on its own. */
const SKIP_FLOOR = 3;
/** Milliseconds per second while the clock races, after the last warning. */
const RACE_STEP_MS = 30;

const WELCOME: PopupMessage = {
  title: 'Meet Iris',
  text: 'Iris is your study buddy. She works on her side of the screen while you work on yours. Leave your device alone until the timer ends.',
  warning: "Don't touch anything",
  confirm: 'Start focusing',
};

/** First click on Iris: a polite reminder. */
const POKE_1: PopupMessage = {
  title: 'Stay focused',
  text: 'Your session is still running. Please leave the screen alone until the timer ends.',
  warning: "Don't touch anything",
  confirm: 'Back to work',
};

/** Second click: the app explains itself again, a little firmer. */
const POKE_2: PopupMessage = {
  eyebrow: 'Focus tip',
  title: 'Good focus means hands off',
  text: 'Every time you touch this device, your focus breaks. Iris is working and so should you, so put it down until the timer rings.',
  confirm: 'OK',
};

/** Third click: not the app anymore. */
const POKE_3: PopupMessage = {
  title: "What do you think you're doing?",
  text: '',
  confirm: 'Sorry',
  alarm: true,
};

/** After "Sorry": the app patches the player out. Iris can't be clicked anymore. */
const PATCHED: PopupMessage = {
  text: 'Bug 0x0F3A-0x77B2, which allowed users to interact with Iris, has been fixed.',
};

/**
 * Session 1. A perfect little Pomodoro app, nothing more.
 * Touching the screen gets polite warnings, and the third touch makes Iris look up for a blink.
 * At 00:21 she blinks up anyway, so every player sees it once.
 * Clicking Iris: a polite card, then a firmer one, then a red "What do you think you're doing?" card.
 * After "Sorry", the app announces it fixed the bug that let users touch Iris: she can't be clicked anymore,
 * and the clock races in red to the end.
 */
export const session1: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let touches = 0;
  let flickered = false;
  /** Where the racing clock stops, or null when it runs normally. */
  let raceTo: number | null = null;
  /** Clicks on Iris so far. */
  let pokes = 0;
  /** A warning card is up, so clicks wait for it. */
  let warning = false;
  /** The app patched the "bug": clicks on Iris do nothing from now on. */
  let patched = false;

  /** Iris herself, not the room around her: her head and body, then her legs under the desk. */
  const onIris = (x: number, y: number) => {
    const fx = x / ctx.frameSide;
    const fy = y / ctx.frameSide;
    const body = fx > 0.21 && fx < 0.47 && fy > 0.25 && fy < 0.74;
    const legs = fx > 0.21 && fx < 0.64 && fy >= 0.74 && fy < 0.98;
    return body || legs;
  };

  /** After the last warning: the app glitches and the clock races in red to the end. */
  const race = () => {
    const to = SKIP_FLOOR;
    if (raceTo !== null || ctx.sessionEnding || !ctx.isHere() || to >= ctx.timer.seconds) {
      return;
    }
    raceTo = to;
    ctx.shake(7, 260);
    ctx.timer.setColor(TIMER_DRAIN_COLOR);
    ctx.timer.setStep(RACE_STEP_MS);
  };

  /** A click on Iris: two warning cards, then the intimidating one, then the race. */
  const poke = async () => {
    if (warning || patched || ctx.sessionEnding) {
      return;
    }
    pokes += 1;
    warning = true;
    if (pokes === 1) {
      await ctx.showPopup(POKE_1);
    } else if (pokes === 2) {
      await ctx.showPopup(POKE_2);
    } else {
      ctx.shake(5, 220);
      await ctx.showPopup(POKE_3);
      patched = true;
      if (ctx.isHere() && !ctx.sessionEnding) {
        await ctx.showPopup(PATCHED);
      }
    }
    warning = false;
    if (patched) {
      race();
    }
  };

  const glance = (ms: number) => {
    flickered = true;
    void flicker(ctx, beats, ART.look, ART.study, ms);
  };

  const touch = () => {
    touches += 1;
    ctx.state.set(KEY.touches, touches);
    // The touches are only counted (the session history shows them). No card per click.
    if (touches === 3) {
      glance(220);
    }
  };

  return {
    start() {
      void ctx.preload([ART.look]);
      beats.after(WELCOME_DELAY_MS, () => {
        if (ctx.isHere() && !ctx.sessionEnding) {
          void ctx.showPopup(WELCOME);
        }
      });
    },

    update(deltaMS) {
      beats.update(deltaMS);
    },

    hoverAt(x, y) {
      return !patched && onIris(x, y);
    },

    pointerDown(x, y) {
      touch();
      if (onIris(x, y)) {
        void poke();
      }
      return false;
    },

    keyDown(code) {
      if (isTouchKey(code)) {
        touch();
      }
      return false;
    },

    timerChange(remaining, previous) {
      if (raceTo !== null && remaining <= raceTo) {
        raceTo = null;
        ctx.timer.setStep(null);
        ctx.timer.setColor(null);
      }
      if (!flickered && previous > FLICKER_AT && remaining <= FLICKER_AT) {
        glance(140);
      }
    },

    summary(unlockedShop) {
      return sessionReport({ unlockedShop });
    },
  };
};
