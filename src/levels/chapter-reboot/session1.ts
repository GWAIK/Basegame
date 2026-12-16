import type { PopupMessage } from '../../popup/Popup';
import type { LevelScriptFactory } from '../LevelScript';
import { TIMER_DRAIN_COLOR } from '../../timer/TimerConfig';
import { ART, Beats, flicker, isTouchKey, KEY, SOUND, sessionReport } from './common';

const WELCOME_DELAY_MS = 700;
/** The second when Iris flickers for everyone, touch or no touch. */
const FLICKER_AT = 21;
/** Seconds a click on Iris throws the clock ahead. A minute is long for a game. */
const CLICK_SKIP = 12;
/** The clock never races below this, so the session still ends on its own. */
const SKIP_FLOOR = 3;
/** Milliseconds per second while the clock races. */
const RACE_STEP_MS = 55;

const WELCOME: PopupMessage = {
  title: 'Meet Iris',
  text: 'Iris is your study buddy. She works on her side of the screen while you work on yours. Leave your device alone until the timer ends.',
  warning: "Don't touch anything",
  confirm: 'Start focusing',
};

/**
 * Session 1. A perfect little Pomodoro app, nothing more.
 * Touching the screen gets polite warnings, and the third touch makes Iris look up for a blink.
 * At 00:21 she blinks up anyway, so every player sees it once.
 * Iris can be clicked: each click glitches the app and the clock races ahead, so the session can be short.
 */
export const session1: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let touches = 0;
  let flickered = false;
  /** Where the racing clock stops, or null when it runs normally. */
  let raceTo: number | null = null;

  /** Iris fills the left half of the study, from her head to the chair. */
  const onIris = (x: number, y: number) => {
    const fx = x / ctx.frameSide;
    const fy = y / ctx.frameSide;
    return fx > 0.17 && fx < 0.62 && fy > 0.24 && fy < 0.98;
  };

  /** A click on Iris: the app glitches and the clock races ahead. */
  const race = () => {
    const to = Math.max(SKIP_FLOOR, ctx.timer.seconds - CLICK_SKIP);
    if (raceTo !== null || ctx.sessionEnding || to >= ctx.timer.seconds) {
      return;
    }
    raceTo = to;
    ctx.playSound(SOUND.glitch, 0.18);
    ctx.shake(7, 260);
    ctx.timer.setColor(TIMER_DRAIN_COLOR);
    ctx.timer.setStep(RACE_STEP_MS);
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
      return onIris(x, y);
    },

    pointerDown(x, y) {
      touch();
      if (onIris(x, y)) {
        race();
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
        ctx.playSound(SOUND.glitch, 0.12);
        glance(140);
      }
    },

    summary(unlockedShop) {
      return sessionReport({ unlockedShop });
    },
  };
};
