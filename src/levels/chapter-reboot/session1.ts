import type { PopupMessage } from '../../popup/Popup';
import type { LevelScriptFactory } from '../LevelScript';
import { ART, Beats, flicker, isTouchKey, KEY, SOUND, sessionReport } from './common';

const WELCOME_DELAY_MS = 700;
/** The second when Iris flickers for everyone, touch or no touch. */
const FLICKER_AT = 21;

const WELCOME: PopupMessage = {
  title: 'Welcome!',
  text: 'Iris is your study buddy. She works on her side of the screen while you work on yours. Leave your device alone until the timer ends.',
  warning: "Don't touch anything",
  confirm: 'Start focusing',
};

/**
 * Session 1. A perfect little Pomodoro app, nothing more.
 * Touching the screen gets polite warnings, and the third touch makes Iris look up for a blink.
 * At 00:21 she blinks up anyway, so every player sees it once.
 */
export const session1: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let touches = 0;
  let flickered = false;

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

    pointerDown() {
      touch();
      return false;
    },

    keyDown(code) {
      if (isTouchKey(code)) {
        touch();
      }
      return false;
    },

    timerChange(remaining, previous) {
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
