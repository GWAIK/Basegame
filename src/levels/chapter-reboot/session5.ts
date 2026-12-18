import type { LevelScriptFactory } from '../LevelScript';
import { ART, Beats, SOUND } from './common';

/** The clock reading at which the screen fades out for good. */
const END_AT = 45;
/** How long the player looks at their own hand before the app takes over. */
const HAND_MS = 4200;

/**
 * The last session. Iris left with the watch, and the menu only says Play.
 * Play opens on the player's own hand, inside the room (user-hand): they are in the app now.
 * The app shuts them down and sits them in her chair. From there, their point of view (user-pov):
 * the desk and the tablet. The app greets its new companion.
 * At 00:45 the screen fades out: the end card, and the menu again.
 */
export const session5: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let seated = false;
  let ending = false;

  /** The app notices the new one standing, cuts to black, and sits them down. */
  const sitDown = async () => {
    ctx.shake(14, 500);
    ctx.toast({ text: 'Companion out of position. Resetting…', holdMs: 2200 });
    await beats.sleep(900);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.fx.fadeBlack(1, 180);
    ctx.playAmbience(null, 1, 0.2);
    await beats.sleep(2000);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.scene?.replaceBackground(ART.userPov, 'width');
    ctx.playAmbience(SOUND.guitar, 0.45, 3);
    await ctx.fx.fadeBlack(0, 1600);
    if (!ctx.isHere()) {
      return;
    }
    seated = true;
    ctx.timer.setVisible(true);
    ctx.timer.resume();
    beats.after(1600, () => {
      if (ctx.isHere()) {
        ctx.toast({ text: 'Welcome, new companion. Your first user is on the way.', holdMs: 4200 });
      }
    });
  };

  const finish = async () => {
    ending = true;
    const token = ctx.beginEnding();
    await ctx.fx.fadeBlack(1, 2200);
    if (!ctx.isEnding(token)) {
      return;
    }
    ctx.playAmbience(null, 1, 1.5);
    await beats.sleep(1200);
    await ctx.titleCard('Focus Together', 'The End');
    if (!ctx.isEnding(token)) {
      return;
    }
    await ctx.goMenu();
  };

  return {
    start() {
      void ctx.preload([ART.userPov]);
      ctx.timer.freezeAt(60);
      ctx.timer.setVisible(false);
      ctx.playAmbience(SOUND.room, 0.45, 2);
      beats.after(HAND_MS, () => {
        if (ctx.isHere()) {
          void sitDown();
        }
      });
    },

    update(deltaMS) {
      beats.update(deltaMS);
    },

    timerChange(remaining, previous) {
      if (seated && !ending && previous > END_AT && remaining <= END_AT) {
        void finish();
      }
    },

    /** The session never ends on its own: the fade at 00:45 does. */
    timerComplete() {
      return true;
    },
  };
};
