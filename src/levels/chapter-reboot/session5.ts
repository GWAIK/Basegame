import type { PopupMessage } from '../../popup/Popup';
import type { LevelScriptFactory } from '../LevelScript';
import {
  ART, Beats, CLOCK_HINT, clockRunsOut, HOLD_LABEL, KEY, onClock, SOUND, sessionReport, WeakHold,
} from './common';
import { settingsApp } from './settingsApp';

type Phase = 'intro' | 'search' | 'give' | 'done';

/** Where her grip gives out without the watch. */
const HOLD_FLOOR = 5;
const HOLD_STEP_MS = 2600;
/** The lock on the jewelry box, in level.json. */
const BOX_LOCK = 'box';
/** Milliseconds the watch keeps the clock in her hand before they come. */
const WATCH_HOLD_MS = 6000;

const WATCH_FOUND: PopupMessage = {
  title: 'Grandmother’s watch',
  text: 'It stopped at 7:45.',
  confirm: 'Take it',
};

/** Hints from Iris while the box is still shut, keyed by the second on the clock. */
const HINTS: Readonly<Record<number, string>> = {
  44: 'Grandma always said the box was mine. Mine, like… my birthday? I can’t remember my birthday.',
  30: 'They wrote everything about me in that app. Tap the clock. My page.',
  18: 'Hurry. Please.',
};

/**
 * Session 5, the first night. Iris is at the glass and the side arrows look around the house.
 * Her room is through the arrows; the jewelry box on the dresser has a four-number lock:
 * her birthday, Apr 17, written on her page in the settings.
 * Bringing the watch back to her lets her hold the clock for real, for a moment, before the app comes.
 */
export const session5: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let phase: Phase = 'intro';
  let inBedroom = false;
  let found = ctx.state.flag(KEY.watch);
  /** What the desk side of the house shows right now: her, holding the clock. */
  let desk: string = ART.glassNight;

  const hold = new WeakHold(
    ctx,
    HOLD_FLOOR,
    HOLD_STEP_MS,
    () => {
      ctx.say('I’m holding it. I can’t for much longer. The box. Please.');
    },
    () => void strain(),
  );

  /** Her grip slips: she is at the end of her strength. */
  const strain = async () => {
    if (phase !== 'search') {
      return;
    }
    desk = ART.powerNight[1];
    ctx.playSound(SOUND.glitch, 0.35);
    ctx.shake(12, 420);
    if (!inBedroom && !ctx.lookTransition.busy) {
      await ctx.scene?.replaceBackground(desk, 'cover');
    }
    if (phase === 'search') {
      ctx.say('It’s slipping… I can’t hold on. Please hurry.', 4200);
    }
  };

  const openSettings = async () => {
    if (ctx.appPage) {
      return;
    }
    ctx.playSound(SOUND.click, 0.6);
    await ctx.openApp(settingsApp({ session: 5, touches: ctx.state.number(KEY.touches) }));
  };

  /** The box sits on the dresser, a little right of center. */
  const onBox = (x: number, y: number) => {
    const fx = x / ctx.frameSide;
    const fy = y / ctx.frameSide;
    return fx > 0.58 && fx < 0.8 && fy > 0.4 && fy < 0.6;
  };

  const look = async (direction: 1 | -1) => {
    const scene = ctx.scene;
    if (!scene || ctx.lookTransition.busy) {
      return;
    }
    const next = inBedroom ? desk : ART.bedroom;
    await ctx.lookTransition.play(direction, scene, async () => {
      await scene.replaceBackground(next, 'cover');
      inBedroom = !inBedroom;
      ctx.setCameraLocked(inBedroom);
    });
    if (!inBedroom && found && phase === 'search') {
      void give();
    }
  };

  const tookWatch = async () => {
    found = true;
    ctx.playSound(SOUND.riseup, 0.4);
    await ctx.showPopup(WATCH_FOUND);
    if (!ctx.isHere()) {
      return;
    }
    ctx.say('Is that it? Bring it here. Please.');
  };

  const give = async () => {
    phase = 'give';
    hold.stop();
    ctx.hideSideArrows();
    ctx.setCameraLocked(false);
    ctx.timer.freezeAt(ctx.timer.seconds);
    await ctx.playDialogue('rb_s5_found');
    if (!ctx.isHere()) {
      return;
    }
    ctx.playSound(SOUND.whisper, 0.35);
    await ctx.fx.fadeBlack(1, 300);
    await ctx.scene?.replaceBackground(ART.watchNight, 'cover');
    ctx.timer.setColor(null);
    ctx.fx.setHold(1, HOLD_LABEL);
    await ctx.fx.fadeBlack(0, 600);
    await ctx.playDialogue('rb_s5_give');
    if (!ctx.isHere()) {
      return;
    }
    // They come. Her grip slips, slowly, then the clock is theirs again.
    ctx.playSound(SOUND.glitch, 0.4);
    ctx.shake(8, 300);
    const steps = 12;
    for (let step = 1; step <= steps; step += 1) {
      await beats.sleep(WATCH_HOLD_MS / steps);
      if (!ctx.isHere()) {
        return;
      }
      ctx.fx.setHold(1 - step / steps);
    }
    ctx.toast({ text: 'Your companion is resting. Session closing early.' });
    phase = 'done';
    clockRunsOut(ctx);
  };

  const begin = async () => {
    ctx.timer.freezeAt(60);
    await beats.sleep(1400);
    if (!ctx.isHere()) {
      return;
    }
    ctx.playAmbience(SOUND.room, 0.5, 3);
    await ctx.fx.fadeBlack(1, 350);
    await ctx.scene?.replaceBackground(ART.glassNight, 'cover');
    await ctx.fx.fadeBlack(0, 500);
    await ctx.playDialogue('rb_s5_night');
    if (!ctx.isHere()) {
      return;
    }
    if (found) {
      void give();
      return;
    }
    // She pushes on the clock.
    ctx.playSound(SOUND.glitch, 0.3);
    ctx.shake(10, 360);
    desk = ART.powerNight[0];
    await ctx.fx.fadeBlack(0.85, 120);
    await ctx.scene?.replaceBackground(desk, 'cover');
    await ctx.fx.fadeBlack(0, 260);
    ctx.say('There. I’m holding it. Go.', 3600);
    phase = 'search';
    ctx.timer.setColor(CLOCK_HINT);
    hold.start();
    void ctx.showSideArrows();
  };

  return {
    start() {
      void ctx.preload([ART.glassNight, ...ART.powerNight, ART.bedroom, ART.watchNight]);
      void begin();
    },

    update(deltaMS) {
      beats.update(deltaMS);
      if (!found && phase === 'search' && ctx.state.flag(KEY.watch)) {
        void tookWatch();
      }
    },

    wantsSideArrows() {
      return phase === 'search';
    },

    async sideArrow(arrow) {
      if (phase === 'search') {
        await look(arrow === 'arrow-right' ? 1 : -1);
      }
    },

    pointerDown(x, y) {
      if (phase !== 'search') {
        return false;
      }
      if (onClock(ctx, x, y)) {
        void openSettings();
        return true;
      }
      if (inBedroom && onBox(x, y)) {
        if (found) {
          ctx.say('That’s it. Bring it to me.');
        } else {
          ctx.playSound(SOUND.click, 0.5);
          ctx.openLock(BOX_LOCK);
        }
        return true;
      }
      return false;
    },

    timerChange(remaining, previous) {
      hold.timerChange(remaining);
      if (phase === 'search' && !found && remaining < previous) {
        const hint = HINTS[remaining];
        if (hint) {
          ctx.say(hint, 5200);
        }
      }
    },

    timerComplete() {
      return phase !== 'done';
    },

    summary() {
      return sessionReport({ note: 'Iris has her watch.' });
    },
  };
};
