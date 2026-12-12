import type { LevelScriptFactory } from '../LevelScript';

/** Shown second when Iris glitches out of the room. */
const GLITCH_AT = 57;
/** Milliseconds of looking around, from the first arrow click, before the wall. */
const LOOK_LIMIT_MS = 10_000;

/**
 * At 00:57 Iris glitches out and the HUD arrows appear. The arrows swap
 * between the empty study and the back room. Ten seconds after the first
 * arrow, or at 00:00, the frame goes black, Iris speaks, and a fake store
 * wall ends the chapter. No coins, no finished day.
 */
export const level3: LevelScriptFactory = (ctx) => {
  let glitched = false;
  let looking = false;
  let lookElapsed = 0;

  const showWall = async () => {
    if (ctx.sessionEnding || !ctx.isHere()) {
      return;
    }
    const token = ctx.beginEnding();
    looking = false;
    ctx.lookTransition.cancel();
    ctx.hideSideArrows();
    ctx.timer.setVisible(false);
    ctx.setCameraLocked(true);
    await ctx.focusScreen.fadeToBlack(700);
    if (!ctx.isEnding(token)) {
      ctx.abortEnding();
      return;
    }
    await ctx.playDialogue('ch1_level3_snooped');
    if (!ctx.isEnding(token)) {
      ctx.focusScreen.close();
      ctx.abortEnding();
      return;
    }
    ctx.focusScreen.showUpdateWall();
  };

  return {
    timerChange(remaining, previous) {
      if (glitched || !(previous > GLITCH_AT && remaining <= GLITCH_AT)) {
        return;
      }
      glitched = true;
      ctx.playSound('/shared/audio/glitch.mp3', 0.55);
      ctx.playAmbience(null, 0);
      ctx.shake(16, 420);
      const scene = ctx.scene;
      if (scene) {
        void scene.replaceBackground('night-study-no-iris.jpg').then(() => {
          if (ctx.scene !== scene || !ctx.isHere()) {
            return;
          }
          void ctx.showSideArrows();
        });
      }
    },

    wantsSideArrows() {
      return glitched;
    },

    /** Left looks left, right looks right. Both stills fade through black. */
    async sideArrow(arrow) {
      const scene = ctx.scene;
      if (!scene) {
        return;
      }
      if (!looking) {
        looking = true;
        lookElapsed = 0;
      }
      const inBackRoom = (scene.currentBackground ?? '').includes('back-room');
      const next = inBackRoom
        ? { path: 'night-study-no-iris.jpg', fit: 'width' as const }
        : { path: 'back-room.webp', fit: 'height' as const };
      const direction = arrow === 'arrow-right' ? 1 : -1;
      await ctx.lookTransition.play(direction, scene, () => scene.replaceBackground(next.path, next.fit));
    },

    update(deltaMS) {
      if (!looking || ctx.sessionEnding || !ctx.isHere()) {
        return;
      }
      lookElapsed += deltaMS;
      if (lookElapsed >= LOOK_LIMIT_MS) {
        void showWall();
      }
    },

    timerComplete() {
      void showWall();
      return true;
    },
  };
};
