import type { GameState } from '../../state/GameState';
import { KEY } from './common';

/** Highest day a menu note exists for, with room to spare. */
const MENU_NOTE_DAYS = 12;

/**
 * Dev jump only: the story state a player has when they reach session <index + 1> the normal way.
 * Day count, shop items from the gates, and old triggers are handled by the engine; this is the rest.
 * Anything earned in that session or later is wiped, so the session plays as if for the first time.
 */
export function rebootDevPreset(state: GameState, index: number): void {
  const from = (session: number, key: string) => {
    if (index >= session) {
      state.set(key, true);
    } else {
      state.delete(key);
    }
  };
  // index is 0-based: session 3 is index 2.
  from(2, 'shop.unlocked');
  from(3, KEY.developer);
  from(4, KEY.gone);
  // The watch is found and given within session 4.
  state.delete(KEY.watch);
  if (index >= 1) {
    state.set(KEY.intro, true);
    // Asked before session 2: answered by now.
    if (!state.has('permission.camera')) {
      state.set('permission.camera', 'allowed');
    }
    if (!state.has(KEY.touches)) {
      state.set(KEY.touches, 23);
    }
  } else {
    state.delete(KEY.touches);
  }
  // Notes up to this day are read (the item they ask for is already given); later ones show again.
  for (let day = 0; day <= MENU_NOTE_DAYS; day += 1) {
    if (day <= index) {
      state.set(`${KEY.menuNote}.${day}`, true);
    } else {
      state.delete(`${KEY.menuNote}.${day}`);
    }
  }
}
