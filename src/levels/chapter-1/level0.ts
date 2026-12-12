import type { PopupMessage } from '../../popup/Popup';
import type { LevelScriptFactory } from '../LevelScript';

/** Lets the room show for a moment before the card covers it. */
const WELCOME_DELAY_MS = 700;

/** How the app presents itself the first time. Edit the wording here. */
const WELCOME: PopupMessage = {
  title: 'Welcome!',
  text: 'Leave your device alone until the timer ends.',
  warning: "Don't touch anything",
  confirm: 'Start focusing',
};

/**
 * The first focus. The welcome card explains the app over the room,
 * and the clock waits until it is closed.
 */
export const level0: LevelScriptFactory = (ctx) => ({
  start() {
    window.setTimeout(() => {
      if (ctx.isHere() && !ctx.sessionEnding) {
        void ctx.showPopup(WELCOME);
      }
    }, WELCOME_DELAY_MS);
  },
});
