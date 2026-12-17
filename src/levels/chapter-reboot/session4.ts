import type { LevelScriptFactory } from '../LevelScript';
import { ART, Beats, CLOCK_HINT, clockRunsOut, KEY, onClock, SOUND, sessionReport, WeakHold } from './common';
import { settingsApp } from './settingsApp';

type Phase = 'intro' | 'search' | 'caught' | 'done';

/** Where her grip gives out. She pins the clock there and begs. */
const HOLD_FLOOR = 8;
/** Milliseconds per second of the clock while she holds it. */
const HOLD_STEP_MS = 2600;
/** Time to read Diagnostics before the app notices. */
const READ_MS = 9000;

/**
 * Session 4. Memory+ is on, and Iris remembers the player.
 * She stands up, comes to the glass and begs for help (day-approach), then holds the clock back
 * with her own strength (day-power1) until her grip slips (day-power2).
 * Tapping the clock opens the settings. Diagnostics, behind a PIN (Oct 31, at the bottom of the history),
 * names what she is and the one thing of hers still on file: Grandma's watch, in her room, at night.
 * The app notices, and the clock runs out at full speed.
 */
export const session4: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  let phase: Phase = 'intro';
  let nudges = 0;
  const seen = new Set<string>();

  const hold = new WeakHold(
    ctx,
    HOLD_FLOOR,
    HOLD_STEP_MS,
    () => {
      ctx.say('I’m losing it. Hurry.');
    },
    () => void strain(),
  );

  /** Her grip slips: she is at the end of her strength. */
  const strain = async () => {
    if (phase !== 'search') {
      return;
    }
    ctx.playSound(SOUND.glitch, 0.35);
    ctx.shake(12, 420);
    await ctx.scene?.replaceBackground(ART.power[1], 'cover');
    if (phase === 'search') {
      ctx.say('It’s slipping. Come on, come on…', 4200);
    }
  };

  const remind = () => {
    if (phase !== 'search' || !ctx.isHere() || ctx.appPage) {
      return;
    }
    nudges += 1;
    const lines = ['The clock. Top corner. Tap it.', 'Please. The clock.'];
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
    ctx.playSound(SOUND.glitch, 0.6);
    ctx.shake(16, 520);
    ctx.toast({ text: 'Unauthorized access to Diagnostics.', holdMs: 2600 });
    await beats.sleep(900);
    if (!ctx.isHere()) {
      return;
    }
    await ctx.playDialogue('rb_s4_found');
    if (!ctx.isHere()) {
      return;
    }
    ctx.playSound(SOUND.glitch, 0.5);
    await ctx.fx.rollback({ label: 'Restoring Iris…', tone: 'error', durationMs: 3400 });
    if (!ctx.isHere()) {
      return;
    }
    await ctx.scene?.replaceBackground(ART.study);
    ctx.playAmbience(SOUND.guitar, 0.4, 3);
    ctx.say('Still here. Still me.');
    phase = 'done';
    clockRunsOut(ctx);
  };

  const onAppAction = (action: string) => {
    if (seen.has(action)) {
      return;
    }
    seen.add(action);
    if (action === 'page:history') {
      ctx.say('Scroll all the way down. That’s where I start.');
    } else if (action === 'page:pin') {
      ctx.say('The day I sat down. It’s on my page. And at the bottom of the history.');
    } else if (action === 'page:diagnostics') {
      ctx.state.set(KEY.diagnostics, true);
      ctx.playSound(SOUND.whisper, 0.35);
      beats.after(READ_MS, () => void caught());
    }
  };

  const openSettings = async () => {
    if (ctx.appPage) {
      return;
    }
    ctx.playSound(SOUND.click, 0.6);
    await ctx.openApp(settingsApp({ session: 4, touches: ctx.state.number(KEY.touches) }), onAppAction);
    if (!ctx.isHere() || phase !== 'search') {
      return;
    }
    if (seen.has('page:diagnostics')) {
      void caught();
      return;
    }
    ctx.say('It’s in there. Diagnostics. Please.');
  };

  const begin = async () => {
    ctx.timer.freezeAt(60);
    await beats.sleep(1200);
    if (!ctx.isHere()) {
      return;
    }
    ctx.playSound(SOUND.glitch, 0.2);
    await ctx.scene?.replaceBackground(ART.look);
    await beats.sleep(700);
    await ctx.playDialogue('rb_s4_remember');
    if (!ctx.isHere()) {
      return;
    }
    // She gets up and comes to the glass, and begs.
    await ctx.fx.fadeBlack(1, 350);
    await ctx.scene?.replaceBackground(ART.glass, 'cover');
    await ctx.fx.fadeBlack(0, 450);
    await ctx.playDialogue('rb_s4_plea');
    if (!ctx.isHere()) {
      return;
    }
    // She pushes on the clock.
    ctx.playAmbience(SOUND.riseup, 0.55, 4);
    ctx.playSound(SOUND.glitch, 0.3);
    ctx.shake(10, 360);
    await ctx.fx.fadeBlack(0.85, 120);
    await ctx.scene?.replaceBackground(ART.power[0], 'cover');
    await ctx.fx.fadeBlack(0, 260);
    ctx.timer.setColor(CLOCK_HINT);
    await beats.sleep(600);
    await ctx.playDialogue('rb_s4_power');
    if (!ctx.isHere()) {
      return;
    }
    phase = 'search';
    hold.start();
    beats.after(10000, remind);
  };

  return {
    start() {
      void ctx.preload([ART.look, ART.glass, ...ART.power, ART.study]);
      void begin();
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

    timerChange(remaining) {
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
