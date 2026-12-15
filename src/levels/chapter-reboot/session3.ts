import type { LevelScriptFactory } from '../LevelScript';
import { ART, Beats, clockRunsOut, SOUND, sessionReport } from './common';

/** Iris looks up again, as if for the first time. */
const NOTICE_AT = 40;

/**
 * Session 3. The restore wiped her: at 00:40 she says hello word for word, a stranger again.
 * Then she finds a note on her own palm, written by an earlier her: they erase you, ask for memory.
 * She begs the player to find it. The app notices, restores her and runs the clock out.
 */
export const session3: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let noticed = false;
  let openedShop = false;

  const notice = async () => {
    noticed = true;
    ctx.timer.freezeAt(NOTICE_AT);
    ctx.cancelActions();
    ctx.setZoomed(false);
    ctx.playSound(SOUND.glitch, 0.28);
    ctx.shake(6, 260);
    ctx.playAmbience(SOUND.riseup, 0.5, 6);
    await ctx.scene?.replaceBackground(ART.look);
    await beats.sleep(900);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s3_again');
    if (!ctx.isHere()) {
      return;
    }

    ctx.playSound(SOUND.whisper, 0.4);
    await ctx.scene?.replaceBackground(ART.hand, 'cover');
    await beats.sleep(1400);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s3_hand');
    // Iris asked for Memory+: from now on the app has a shop.
    if (!ctx.state.flag('shop.unlocked')) {
      ctx.state.set('shop.unlocked', true);
      openedShop = true;
    }
    if (!ctx.isHere()) {
      return;
    }

    ctx.playSound(SOUND.glitch, 0.55);
    ctx.shake(14, 420);
    ctx.toast({ text: 'Your companion is having trouble focusing. Restoring…', holdMs: 2600 });
    await ctx.fx.rollback({ label: 'Restoring Iris…', tone: 'error', durationMs: 3600 });
    if (!ctx.isHere()) {
      return;
    }
    await ctx.scene?.replaceBackground(ART.study);
    ctx.playAmbience(SOUND.guitar, 0.45, 2);
    clockRunsOut(ctx);
  };

  return {
    start() {
      void ctx.preload([ART.look, ART.hand]);
      beats.after(900, () => {
        if (ctx.isHere()) {
          ctx.toast({ text: 'Welcome back! Iris is happy to see you.' });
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
      return sessionReport({ unlockedShop: openedShop });
    },
  };
};
