import type { PopupMessage } from '../../popup/Popup';
import type { LevelScriptFactory } from '../LevelScript';
import {
  ART, Beats, CLOCK_HINT, KEY, onClock, SOUND, WeakHold,
} from './common';
import { settingsApp } from './settingsApp';

type Phase = 'intro' | 'search' | 'entity' | 'give' | 'done';

/** Where her grip gives out without the watch. */
const HOLD_FLOOR = 5;
const HOLD_STEP_MS = 2600;
/** The padlock on the chest in the other room, in level.json. */
const BOX_LOCK = 'box';
const WATCH_FOUND: PopupMessage = {
  text: 'You found an old watch.',
};

/** She is gone, and the app goes down with her. */
const CRASH: PopupMessage = {
  title: 'Focus Together quit unexpectedly.',
  text: '',
  confirm: 'Reopen',
  tone: 'error',
};

/**
 * Hints from Iris while the box is still shut, keyed by the second on the clock:
 * before she has seen the chest, then once she knows the code is her birthday.
 */
const HINTS: Readonly<Record<number, readonly [before: string, after: string]>> = {
  44: ['Did you find anything? Try the arrows.', 'It’s my birthday, and the app knows everything about me, so tap the clock.'],
  30: ['There has to be something, so look in the other room.', 'Tap the clock, my birthday has to be in there somewhere.'],
  18: ['Please, hurry.', 'Please, hurry.'],
};

/**
 * Session 4, the night (beta). Iris is at the glass: the map is bigger than her room, and something
 * hidden in it can free her. She does not know what, or where. She slows the clock and the side
 * arrows look around the house. The other room has a chest with a four-number padlock: her birthday,
 * Apr 17, highlighted on her page in the settings. Inside, an old watch.
 * Coming back with the watch, the player finds something else in the way (entity-2), telling them not to.
 * Then the watch goes to Iris. It works: she laughs, she is gone, and the app crashes into the new menu.
 */
export const session4: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let phase: Phase = 'intro';
  let inBedroom = false;
  /** She has seen the chest once and knows it: the code is her birthday. */
  let knowsChest = false;
  let found = ctx.state.flag(KEY.watch);
  /** What the desk side of the house shows right now: her, holding the clock. */
  let desk: string = ART.glassNight;

  const hold = new WeakHold(
    ctx,
    HOLD_FLOOR,
    HOLD_STEP_MS,
    () => {
      ctx.say('I can’t do this much longer, so please, the chest.');
    },
    () => void strain(),
  );

  /** Her grip slips: she is at the end of her strength. */
  const strain = async () => {
    if (phase !== 'search') {
      return;
    }
    desk = ART.powerNight[1];
    ctx.shake(12, 420);
    if (!inBedroom && !ctx.lookTransition.busy) {
      await ctx.scene?.replaceBackground(desk, 'cover');
    }
    if (phase === 'search') {
      ctx.say('It’s slipping, so you have to hurry.', 4200);
    }
  };

  const openSettings = async () => {
    if (ctx.appPage) {
      return;
    }
    ctx.playSound(SOUND.click, 0.6);
    await ctx.openApp(settingsApp({ session: 4, touches: ctx.state.number(KEY.touches) }));
  };

  /** Her room: the chest shut until the padlock opens, then with its lid up. */
  const room = () => (found ? ART.chestOpen : ART.chest);

  /** The chest sits on the floor, left of the plant. */
  const onBox = (x: number, y: number) => {
    const fx = x / ctx.frameSide;
    const fy = y / ctx.frameSide;
    return fx > 0.26 && fx < 0.72 && fy > 0.6 && fy < 0.94;
  };

  const look = async (direction: 1 | -1) => {
    const scene = ctx.scene;
    if (!scene || ctx.lookTransition.busy) {
      return;
    }
    // Back from her room with the watch, it is standing where she was.
    const next = inBedroom ? (found && phase === 'search' ? ART.entity2 : desk) : room();
    await ctx.lookTransition.play(direction, scene, async () => {
      await scene.replaceBackground(next, 'cover');
      inBedroom = !inBedroom;
      ctx.setCameraLocked(inBedroom);
    });
    if (!inBedroom && found && phase === 'search') {
      void blocked();
    } else if (inBedroom && !found && !knowsChest && phase === 'search') {
      knowsChest = true;
      void ctx.playDialogue('rb_s4_chest');
    }
  };

  /** On the way back with the watch: it stands in the doorway and talks. */
  const blocked = async () => {
    phase = 'entity';
    hold.stop();
    ctx.hideSideArrows();
    ctx.setCameraLocked(false);
    ctx.timer.freezeAt(ctx.timer.seconds);
    ctx.timer.setColor(null);
    ctx.fx.setHold(null);
    ctx.playAmbience(null, 1, 0.3);
    ctx.shake(16, 600);
    await ctx.scene?.replaceBackground(ART.entity2, 'cover');
    ctx.playSound(SOUND.whisper, 0.5);
    await beats.sleep(1800);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s4_entity', { keepMusic: true });
    if (!ctx.isHere()) {
      return;
    }
    await ctx.fx.fadeBlack(1, 250);
    await ctx.scene?.replaceBackground(ART.glassNight, 'cover');
    ctx.playAmbience(SOUND.night, 0.5, 1);
    await beats.sleep(500);
    await ctx.fx.fadeBlack(0, 700);
    if (!ctx.isHere()) {
      return;
    }
    void give();
  };

  const tookWatch = async () => {
    found = true;
    if (inBedroom && !ctx.lookTransition.busy) {
      await ctx.scene?.replaceBackground(ART.chestOpen, 'cover');
    }
    ctx.playSound(SOUND.whisper, 0.45);
    await ctx.showPopup(WATCH_FOUND);
    if (!ctx.isHere()) {
      return;
    }
    ctx.say('Is that it? Bring it here, quick.');
  };

  const give = async () => {
    phase = 'give';
    hold.stop();
    ctx.hideSideArrows();
    ctx.setCameraLocked(false);
    ctx.timer.freezeAt(ctx.timer.seconds);
    await ctx.playDialogue('rb_s4_found');
    if (!ctx.isHere()) {
      return;
    }
    ctx.playSound(SOUND.whisper, 0.35);
    await ctx.fx.fadeBlack(1, 300);
    await ctx.scene?.replaceBackground(ART.clockHand, 'cover');
    ctx.timer.setColor(null);
    await ctx.fx.fadeBlack(0, 600);
    await ctx.playDialogue('rb_s4_give');
    if (!ctx.isHere()) {
      return;
    }
    await ctx.fx.fadeBlack(1, 300);
    await ctx.scene?.replaceBackground(ART.clockSmile, 'cover');
    await ctx.fx.fadeBlack(0, 500);
    await ctx.playDialogue('rb_s4_laugh');
    if (!ctx.isHere()) {
      return;
    }
    // She is gone, and the app goes down with her.
    phase = 'done';
    ctx.state.set(KEY.gone, true);
    ctx.timer.setColor(null);
    ctx.playAmbience(null, 1, 0.4);
    ctx.shake(14, 900);
    await ctx.fx.fadeBlack(1, 1600);
    ctx.timer.setVisible(false);
    await beats.sleep(900);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.showPopup(CRASH);
    if (!ctx.isHere()) {
      return;
    }
    ctx.endDay();
  };

  const begin = async () => {
    ctx.timer.freezeAt(60);
    await beats.sleep(1400);
    if (!ctx.isHere()) {
      return;
    }
    ctx.playAmbience(SOUND.night, 0.5, 3);
    await ctx.fx.fadeBlack(1, 350);
    await ctx.scene?.replaceBackground(ART.glassNight, 'cover');
    await ctx.fx.fadeBlack(0, 500);
    await ctx.playDialogue('rb_s4_night');
    if (!ctx.isHere()) {
      return;
    }
    if (found) {
      void blocked();
      return;
    }
    // She pushes on the clock.
    ctx.shake(10, 360);
    desk = ART.powerNight[0];
    await ctx.fx.fadeBlack(0.85, 120);
    await ctx.scene?.replaceBackground(desk, 'cover');
    await ctx.fx.fadeBlack(0, 260);
    ctx.say('Okay, I’ve got it, so go.', 3600);
    phase = 'search';
    ctx.timer.setColor(CLOCK_HINT);
    hold.start();
    void ctx.showSideArrows();
  };

  return {
    start() {
      void ctx.preload([ART.glassNight, ...ART.powerNight, ART.chest, ART.chestOpen, ART.entity2, ART.clockHand, ART.clockSmile]);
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

    hoverAt(x, y) {
      return phase === 'search' && (onClock(ctx, x, y) || (inBedroom && onBox(x, y)));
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
          ctx.say('Bring it to me, please.');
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
          ctx.say(hint[knowsChest ? 1 : 0], 5200);
        }
      }
    },

    timerComplete() {
      return phase !== 'done';
    },

    // The crash popup already said it all: the new menu opens on its own.
    summary() {
      return false;
    },
  };
};
