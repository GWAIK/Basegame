import type { LevelScriptFactory } from '../LevelScript';
import { ART, Beats, clockRunsOut, SOUND, sessionReport } from './common';

/** Iris looks up. */
const NOTICE_AT = 45;

/**
 * Session 2. At 00:45 Iris looks straight out of the app and talks to the player.
 * She is scared and asks for help. The app cuts her off, restores her,
 * and runs the clock down at full speed.
 */
export const session2: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let noticed = false;

  const notice = async () => {
    noticed = true;
    ctx.timer.freezeAt(NOTICE_AT);
    ctx.cancelActions();
    ctx.setZoomed(false);
    ctx.playSound(SOUND.glitch, 0.28);
    ctx.shake(6, 260);
    ctx.playAmbience(SOUND.riseup, 0.6, 6);
    await ctx.scene?.replaceBackground(ART.look);
    await beats.sleep(900);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s2_notice');
    if (!ctx.isHere()) {
      return;
    }

    // The app heard her. It cuts in mid-sentence.
    ctx.playSound(SOUND.glitch, 0.55);
    ctx.shake(14, 420);
    ctx.toast({ text: 'Your companion lost focus. Restoring…', holdMs: 2600 });
    await ctx.fx.rollback({ label: 'Restoring Iris to a stable state…', tone: 'error', durationMs: 3600 });
    if (!ctx.isHere()) {
      return;
    }
    await ctx.scene?.replaceBackground(ART.study);
    ctx.playAmbience(SOUND.guitar, 0.5, 2);
    ctx.toast({ text: 'Iris has been restored. Session closing early.' });
    clockRunsOut(ctx);
  };

  return {
    start() {
      void ctx.preload([ART.look]);
      beats.after(900, () => {
        if (ctx.isHere()) {
          ctx.toast({ text: 'Welcome back! Ready for another session?' });
        }
      });
    },

    update(deltaMS) {
      beats.update(deltaMS);
    },

    timerChange(remaining, previous) {
      if (!noticed && previous > NOTICE_AT && remaining <= NOTICE_AT) {
        void notice();
      }
    },

    summary() {
      return sessionReport({ note: 'Iris was restored.' });
    },
  };
};
