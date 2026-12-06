import { TIMER_DRAIN_COLOR, TIMER_DRAIN_STEP_MS } from '../../timer/TimerConfig';
import type { LevelScriptFactory } from '../LevelScript';

/** Shown second when Iris looks up. */
const CAUGHT_AT = 20;

/**
 * At 00:20 the clock freezes, Iris looks up and talks.
 * Her "GET OUT. # event: level1_kick" line drains the clock in red, and the day ends as usual.
 */
export const level1: LevelScriptFactory = (ctx) => {
  let caught = false;

  const kickOut = () => {
    if (!ctx.isHere() || ctx.sessionEnding) {
      return;
    }
    ctx.timer.drainToZero(TIMER_DRAIN_COLOR, TIMER_DRAIN_STEP_MS);
  };

  return {
    timerChange(remaining, previous) {
      if (caught || !(previous > CAUGHT_AT && remaining <= CAUGHT_AT)) {
        return;
      }
      caught = true;
      ctx.timer.freezeAt(CAUGHT_AT);
      ctx.setZoomed(false);
      ctx.cancelActions();
      ctx.playAmbience('/shared/audio/riseup.mp3', 0.7, 16);
      const scene = ctx.scene;
      if (scene) {
        scene.consumeTrigger('trigger-1');
        scene.consumeTrigger('trigger-2');
        void scene.replaceBackground('day-study-look.webp');
      }
      void ctx.playDialogue('ch1_level1_caught').then(kickOut);
    },

    inkEvent(name) {
      if (name === 'level1_kick') {
        kickOut();
      }
    },
  };
};
