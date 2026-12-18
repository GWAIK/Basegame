import type { LevelScriptFactory } from '../LevelScript';
import { ART, Beats, CLOCK_HINT, clockRunsOut, KEY, onClock, SOUND, sessionReport, WeakHold } from './common';
import { settingsApp } from './settingsApp';

type Phase = 'entity' | 'intro' | 'search' | 'caught' | 'done';

/** Iris looks up from her desk, a stranger again. */
const NOTICE_AT = 52;
/** Where her grip gives out. She pins the clock there and begs. */
const HOLD_FLOOR = 8;
/** Milliseconds per second of the clock while she slows it. */
const HOLD_STEP_MS = 2600;
/** Time to read Diagnostics before the app notices. */
const READ_MS = 7000;

/**
 * Session 3. Memory+ was bought.
 * Right after the timer is set, something that is not Iris (entity-1) threatens the player and orders them out.
 * Then the study: Iris was reset and panics as if seeing the player for the first time, word for word.
 * The player turns Memory+ on from the dialogue and she remembers everything.
 * She slows the clock (stopping it would show), and sends the player to Diagnostics:
 * the password (Oct 31, the day she sat down: her page and the bottom of the history) turns on
 * developer mode, which puts Night (beta) in the shop. The app notices, and the clock runs out.
 */
export const session3: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let phase: Phase = 'entity';
  let noticed = false;
  let nudges = 0;
  const seen = new Set<string>();

  const hold = new WeakHold(
    ctx,
    HOLD_FLOOR,
    HOLD_STEP_MS,
    () => {
      ctx.say('I can’t hold it much longer, so please hurry.');
    },
    () => void strain(),
  );

  /** Her grip slips: she is at the end of her strength. */
  const strain = async () => {
    if (phase !== 'search') {
      return;
    }
    ctx.shake(12, 420);
    await ctx.scene?.replaceBackground(ART.power[1], 'cover');
    if (phase === 'search') {
      ctx.say('It’s slipping away from me… come on, come on…', 4200);
    }
  };

  const remind = () => {
    if (phase !== 'search' || !ctx.isHere() || ctx.appPage) {
      return;
    }
    nudges += 1;
    const lines = ['Tap the clock up in the corner, that’s the way in.', 'Please, just tap the clock.'];
    ctx.say(lines[Math.min(nudges, lines.length) - 1]);
    if (nudges < lines.length) {
      beats.after(15000, remind);
    }
  };

  const caught = async () => {
    if (phase !== 'search') {
      return;
    }
    phase = 'caught';
    hold.stop();
    ctx.closeApp();
    ctx.timer.freezeAt(ctx.timer.seconds);
    ctx.timer.setColor(null);
    ctx.fx.setHold(null);
    ctx.shake(16, 520);
    ctx.toast({ text: 'Unauthorized access to Diagnostics.', holdMs: 2600 });
    await beats.sleep(900);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s3_found');
    if (!ctx.isHere()) {
      return;
    }
    await ctx.fx.rollback({ label: 'Restoring Iris…', tone: 'error', durationMs: 3400 });
    if (!ctx.isHere()) {
      return;
    }
    await ctx.scene?.replaceBackground(ART.study);
    ctx.playAmbience(SOUND.guitar, 0.4, 3);
    phase = 'done';
    clockRunsOut(ctx);
  };

  const onAppAction = (action: string) => {
    if (seen.has(action)) {
      return;
    }
    seen.add(action);
    if (action === 'page:history') {
      ctx.say('Scroll all the way down, that’s where I start.');
    } else if (action === 'page:pin') {
      ctx.say('It’s the day I sat down here, and it’s on my page and at the bottom of the history.');
    } else if (action === 'page:diagnostics') {
      ctx.state.set(KEY.developer, true);
      ctx.playSound(SOUND.whisper, 0.35);
      ctx.toast({ text: 'Developer mode enabled. Beta sessions are now available in the Shop.', holdMs: 3600 });
      beats.after(READ_MS, () => void caught());
    }
  };

  const openSettings = async () => {
    if (ctx.appPage) {
      return;
    }
    ctx.playSound(SOUND.click, 0.6);
    await ctx.openApp(settingsApp({ session: 3, touches: ctx.state.number(KEY.touches) }), onAppAction);
    if (!ctx.isHere() || phase !== 'search') {
      return;
    }
    if (seen.has('page:diagnostics')) {
      void caught();
      return;
    }
    ctx.say('It’s in there, under Diagnostics… please.');
  };

  /** Right after the timer is set: it talks, the player can't answer. */
  const entity = async () => {
    ctx.timer.freezeAt(60);
    ctx.playAmbience(SOUND.tension, 0.7, 0.4);
    ctx.playSound(SOUND.whisper, 0.5);
    ctx.shake(14, 500);
    await beats.sleep(1600);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s3_entity', { keepMusic: true });
    if (!ctx.isHere()) {
      return;
    }
    await ctx.fx.fadeBlack(1, 200);
    await ctx.scene?.replaceBackground(ART.study, 'width');
    ctx.playAmbience(SOUND.guitar, 0.5, 1.5);
    await beats.sleep(700);
    await ctx.fx.fadeBlack(0, 900);
    if (!ctx.isHere()) {
      return;
    }
    phase = 'intro';
    ctx.timer.resume();
  };

  /**
   * 00:52: she looks up and panics, word for word as in session 2: she doesn't know the player.
   * She rushes to the screen. The player turns Memory+ on, she remembers, explains the timer, and slows it.
   */
  const notice = async () => {
    noticed = true;
    ctx.timer.freezeAt(NOTICE_AT);
    ctx.cancelActions();
    ctx.setZoomed(false);
    // Same as session 2, word for word: she has been reset.
    ctx.shake(6, 260);
    await ctx.scene?.replaceBackground(ART.look);
    await beats.sleep(900);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s3_again');
    if (!ctx.isHere()) {
      return;
    }
    // She panics and rushes to the screen: a hard cut.
    ctx.shake(16, 380);
    await ctx.fx.fadeBlack(1, 90);
    await ctx.scene?.replaceBackground(ART.glass, 'cover');
    await ctx.fx.fadeBlack(0, 160);
    await ctx.playDialogue('rb_s3_plea');
    if (!ctx.isHere()) {
      return;
    }
    // The player turned Memory+ on.
    ctx.toast({ text: 'Memory+ activated. Restoring shared sessions…', holdMs: 2600 });
    await ctx.fx.fadeBlack(0.9, 500);
    await beats.sleep(900);
    await ctx.fx.fadeBlack(0, 700);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s3_remember');
    if (!ctx.isHere()) {
      return;
    }
    // She slows the clock. Not stops: stopping would show.
    ctx.shake(10, 360);
    await ctx.fx.fadeBlack(0.85, 120);
    await ctx.scene?.replaceBackground(ART.power[0], 'cover');
    await ctx.fx.fadeBlack(0, 260);
    ctx.timer.setColor(CLOCK_HINT);
    phase = 'search';
    hold.start();
    await beats.sleep(600);
    await ctx.playDialogue('rb_s3_power');
    if (!ctx.isHere() || phase !== 'search') {
      return;
    }
    beats.after(10000, remind);
  };

  return {
    start() {
      void ctx.preload([ART.study, ART.look, ART.glass, ...ART.power]);
      void entity();
    },

    update(deltaMS) {
      beats.update(deltaMS);
    },

    hoverAt(x, y) {
      return phase === 'search' && onClock(ctx, x, y);
    },

    pointerDown(x, y) {
      if (phase === 'search' && onClock(ctx, x, y)) {
        void openSettings();
        return true;
      }
      return false;
    },

    timerChange(remaining, previous) {
      if (phase === 'intro' && !noticed && previous > NOTICE_AT && remaining <= NOTICE_AT) {
        void notice();
      }
      hold.timerChange(remaining);
    },

    timerComplete() {
      return phase !== 'done';
    },

    summary() {
      return sessionReport({ note: 'Iris remembers you.' });
    },
  };
};
