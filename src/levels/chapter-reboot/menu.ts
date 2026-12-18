import type { OnboardingPage } from '../../onboarding/Onboarding';
import { START_CHAPTER } from '../../progression/Progression';
import type { LevelScriptFactory } from '../LevelScript';
import { Beats, KEY } from './common';

const CHAPTER = 'chapter-reboot';
const TITLE = 'Focus Together with Iris';

/** The first thing a new player sees, the way focus apps greet you: one idea per page. */
const INTRO: readonly OnboardingPage[] = [
  {
    art: 'timer',
    title: 'Focus Together',
    text: 'A Pomodoro timer for homework, reading, or anything that needs your full attention.',
  },
  {
    art: 'task',
    title: 'One thing at a time',
    text: 'Pick something to work on, press Start Focus, and stay with it until the timer ends.',
  },
  {
    art: 'phone',
    title: 'Hands off',
    text: 'Leave the screen alone while the clock runs. Every finished session earns you coins.',
  },
];

/** What Iris leaves on the menu after a day, keyed by the number of days played. Shown once each. */
const NOTES: Readonly<Record<number, string>> = {
  2: 'Memory+ is in the shop, so buy it, and turn it on when you see me.',
  3: 'Night (beta) is in the shop now, so get it, and don’t come back during the day.',
};

/**
 * The menu while the "Reboot" chapter is the current one.
 * On the very first menu, onboarding pages say this is a Pomodoro app and how to use it.
 * Between sessions Iris slips a note onto the menu. Once she is gone the app's title loses her name.
 * Other chapters keep the menu as level.json draws it.
 */
export const rebootMenu: LevelScriptFactory = (ctx) => {
  const beats = new Beats();
  const inChapter = () => (ctx.state.text('chapter') ?? START_CHAPTER) === CHAPTER;

  return {
    start() {
      if (!inChapter()) {
        ctx.scene?.setText(0, TITLE);
        return;
      }
      // Iris is gone: the app keeps its name without her, and only Play is left (menu level.json).
      const gone = ctx.state.flag(KEY.gone);
      ctx.scene?.setText(0, gone ? 'Focus Together' : TITLE);
      if (gone) {
        return;
      }
      const day = ctx.state.number(`day.${CHAPTER}`);
      if (day === 0 && !ctx.state.flag(KEY.intro)) {
        ctx.state.set(KEY.intro, true);
        void ctx.showOnboarding(INTRO);
      }
      const note = NOTES[day];
      const key = `${KEY.menuNote}.${day}`;
      if (note && !ctx.state.flag(key)) {
        ctx.state.set(key, true);
        beats.after(2600, () => {
          if (ctx.isHere()) {
            ctx.say(note, 5000);
          }
        });
      }
    },

    update(deltaMS) {
      beats.update(deltaMS);
    },
  };
};
