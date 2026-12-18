import type { LevelScriptFactory } from '../LevelScript';
import { ART, Beats, clockRunsOut, SOUND, sessionReport } from './common';

/** Iris looks up. */
const NOTICE_AT = 45;

/**
 * Session 2. At 00:45 Iris looks up: is someone there?
 * She panics and rushes to the screen, holding on to it. No time to explain: the app is watching
 * and will reset her any moment. Buy Memory+, she'll tell everything next time.
 * The app cuts her off mid-word, restores her and runs the clock down. From now on the app has a shop.
 */
export const session2: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let noticed = false;
  let openedShop = false;

  const notice = async () => {
    noticed = true;
    ctx.timer.freezeAt(NOTICE_AT);
    ctx.cancelActions();
    ctx.setZoomed(false);
    ctx.shake(6, 260);
    await ctx.scene?.replaceBackground(ART.look);
    await beats.sleep(900);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s2_notice');
    if (!ctx.isHere()) {
      return;
    }
    // She panics and rushes to the screen: no fade, a hard cut.
    ctx.shake(16, 380);
    await ctx.fx.fadeBlack(1, 90);
    await ctx.scene?.replaceBackground(ART.glass, 'cover');
    await ctx.fx.fadeBlack(0, 160);
    await ctx.playDialogue('rb_s2_break');
    if (!ctx.isHere()) {
      return;
    }

    // "They're here—": the app cuts her off.
    ctx.shake(18, 700);
    ctx.toast({ text: 'Your companion lost focus. Restoring…', holdMs: 2600 });
    if (!ctx.state.flag('shop.unlocked')) {
      ctx.state.set('shop.unlocked', true);
      openedShop = true;
    }
    await ctx.fx.rollback({ label: 'Restoring Iris to a stable state…', tone: 'error', durationMs: 3800 });
    if (!ctx.isHere()) {
      return;
    }
    await ctx.scene?.replaceBackground(ART.study);
    ctx.playAmbience(SOUND.guitar, 0.5, 2);
    ctx.toast({ text: 'Iris has been restored, so this session will close early.' });
    clockRunsOut(ctx);
  };

  return {
    start() {
      void ctx.preload([ART.look, ART.glass]);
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
      return sessionReport({ unlockedShop: openedShop, note: openedShop ? undefined : 'Iris was restored.' });
    },
  };
};
