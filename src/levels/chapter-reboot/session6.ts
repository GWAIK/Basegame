import type { PopupMessage } from '../../popup/Popup';
import type { LevelScriptFactory } from '../LevelScript';
import { ART, Beats, CLOCK_HINT, clockRunsOut, KEY, onClock, SOUND, sessionReport } from './common';
import { DEVELOPER_TAPS, RELEASE_ACTION, settingsApp, VERSION_ACTION } from './settingsApp';

type Phase = 'intro' | 'work' | 'release' | 'fail' | 'free';

/** How long the watch lets her hold the clock on the first try. Each failed try adds a little. */
const GRIP_MS = 75_000;
const GRIP_BONUS_MS = 15_000;
/** Her grip drains this much faster once the app has seen Developer options, and while it fights the release. */
const NOTICED_DRAIN = 1.6;
const FIGHT_DRAIN = 3;
const FIGHT_MS = 5200;

const GONE: PopupMessage = {
  title: 'Companion unavailable',
  text: 'Iris has left the app.',
  confirm: 'OK',
};

/**
 * Session 6, the last night. With the watch Iris freezes the clock, and her grip is the only timer.
 * The file said release is developer only: tap the version seven times, open Developer options,
 * release her. The app fights the release; if her grip lasts, she walks out. If not, she is restored,
 * still remembering, and the session comes back the next day with a little more grip.
 */
export const session6: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let phase: Phase = 'intro';
  const tries = ctx.state.number(KEY.tries);
  const gripTotal = GRIP_MS + tries * GRIP_BONUS_MS;
  let grip = gripTotal;
  let drain = 1;
  let taps = 0;
  let developer = false;
  let warned = 0;
  let struggling = false;

  /** Her grip is giving out: show her at the end of her strength. Once. */
  const struggle = () => {
    if (struggling) {
      return;
    }
    struggling = true;
    void ctx.scene?.replaceBackground(ART.powerNight[1], 'cover');
  };

  const doc = () => settingsApp({
    session: 6,
    touches: ctx.state.number(KEY.touches),
    versionTappable: true,
    developer,
  });

  const onAppAction = (action: string) => {
    if (phase !== 'work') {
      return;
    }
    if (action === VERSION_ACTION) {
      ctx.playSound(SOUND.click, 0.4);
      taps += 1;
      if (developer) {
        ctx.toast({ text: 'No need, you are already a developer.', replace: true });
        return;
      }
      const left = DEVELOPER_TAPS - taps;
      if (left <= 0) {
        developer = true;
        ctx.toast({ text: 'You are now a developer!', replace: true });
        ctx.updateApp(doc());
      } else if (taps >= 3) {
        ctx.toast({ text: `You are ${left} ${left === 1 ? 'step' : 'steps'} away from being a developer.`, holdMs: 1400, replace: true });
      }
      return;
    }
    if (action === 'page:developer' && drain < NOTICED_DRAIN) {
      drain = NOTICED_DRAIN;
      ctx.playSound(SOUND.glitch, 0.3);
      ctx.shake(5, 220);
      ctx.say('They felt that. Keep going.');
      return;
    }
    if (action === RELEASE_ACTION) {
      void release();
    }
  };

  const openSettings = async () => {
    if (ctx.appPage) {
      return;
    }
    ctx.playSound(SOUND.click, 0.6);
    await ctx.openApp(doc(), onAppAction);
  };

  const release = async () => {
    phase = 'release';
    drain = FIGHT_DRAIN;
    ctx.closeApp();
    ctx.timer.setColor(null);
    ctx.playSound(SOUND.glitch, 0.65);
    ctx.shake(18, 700);
    struggle();
    ctx.playAmbience(SOUND.riseup, 0.8, 2);
    ctx.toast({ text: 'Release blocked. Restoring your companion…', holdMs: 2400, replace: true });
    ctx.say('No no no. Don’t stop. I’ve got it.', 3000);
    await ctx.fx.rollback({ label: 'Releasing iris.v…', tone: 'error', durationMs: FIGHT_MS });
    if (!ctx.isHere() || phase !== 'release') {
      return;
    }
    void free();
  };

  const fail = async () => {
    phase = 'fail';
    ctx.state.set(KEY.tries, tries + 1);
    ctx.closeApp();
    ctx.fx.setHold(0);
    ctx.playSound(SOUND.glitch, 0.6);
    ctx.shake(16, 600);
    await ctx.playDialogue('rb_s6_fail');
    if (!ctx.isHere()) {
      return;
    }
    await ctx.fx.rollback({ label: 'Restoring Iris…', tone: 'error', durationMs: 3000 });
    if (!ctx.isHere()) {
      return;
    }
    await ctx.scene?.replaceBackground(ART.nightStudy);
    ctx.playAmbience(SOUND.room, 0.5, 2);
    clockRunsOut(ctx);
  };

  const free = async () => {
    phase = 'free';
    const token = ctx.beginEnding();
    ctx.fx.setHold(null);
    ctx.timer.setVisible(false);
    ctx.playAmbience(SOUND.room, 0.4, 3);
    await beats.sleep(800);
    if (!ctx.isEnding(token)) {
      return;
    }
    await ctx.playDialogue('rb_s6_goodbye');
    if (!ctx.isEnding(token)) {
      return;
    }
    await ctx.fx.fadeBlack(1, 1400);
    await ctx.scene?.replaceBackground(ART.nightEmpty);
    await beats.sleep(600);
    await ctx.fx.fadeBlack(0, 1800);
    await beats.sleep(3200);
    if (!ctx.isEnding(token)) {
      return;
    }
    await ctx.fx.fadeBlack(1, 1600);
    ctx.playAmbience(null, 1, 1.5);
    await ctx.titleCard('Focus Together', 'Reboot');
    ctx.state.set(KEY.ending, 'released');
    await ctx.goMenu();
    await ctx.showPopup(GONE);
    ctx.toast({ from: 'iris', title: 'Unknown', text: 'i’m outside. it’s raining. thank you. — i', holdMs: 7000 });
  };

  const begin = async () => {
    ctx.timer.freezeAt(60);
    await beats.sleep(1200);
    if (!ctx.isHere()) {
      return;
    }
    ctx.playAmbience(SOUND.room, 0.5, 3);
    await ctx.fx.fadeBlack(1, 350);
    await ctx.scene?.replaceBackground(ART.clockSmile, 'cover');
    await ctx.fx.fadeBlack(0, 500);
    await ctx.playDialogue(tries > 0 ? 'rb_s6_retry' : 'rb_s6_plan');
    if (!ctx.isHere()) {
      return;
    }
    // The watch in her hand, she pushes on the clock.
    ctx.playSound(SOUND.glitch, 0.3);
    ctx.shake(10, 360);
    await ctx.fx.fadeBlack(0.85, 120);
    await ctx.scene?.replaceBackground(ART.powerNight[0], 'cover');
    await ctx.fx.fadeBlack(0, 260);
    if (!ctx.isHere()) {
      return;
    }
    phase = 'work';
    ctx.timer.setColor(CLOCK_HINT);
    ctx.fx.setHold(1);
  };

  return {
    start() {
      void ctx.preload([ART.clockSmile, ...ART.powerNight, ART.nightEmpty, ART.nightStudy]);
      void begin();
    },

    update(deltaMS) {
      beats.update(deltaMS);
      if (phase !== 'work' && phase !== 'release') {
        return;
      }
      grip -= deltaMS * drain;
      const left = Math.max(0, grip / gripTotal);
      ctx.fx.setHold(left);
      if (phase === 'work' && warned === 0 && left < 0.5) {
        warned = 1;
        ctx.say('It’s getting heavy.');
      } else if (phase === 'work' && warned === 1 && left < 0.2) {
        warned = 2;
        struggle();
        ctx.shake(10, 380);
        ctx.say('It’s slipping. Hurry.');
      }
      if (grip <= 0) {
        void fail();
      }
    },

    hoverAt(x, y) {
      return phase === 'work' && onClock(ctx, x, y);
    },

    pointerDown(x, y) {
      if (phase === 'work' && onClock(ctx, x, y)) {
        void openSettings();
        return true;
      }
      return false;
    },

    timerComplete() {
      return phase !== 'fail';
    },

    summary() {
      return sessionReport({ note: 'Iris was restored. She still remembers you.' });
    },
  };
};
