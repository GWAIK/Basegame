import type { PopupMessage } from './Popup';

/** Coins given when a focus day ends and the menu comes back. */
export const DAY_COINS = 10;

export function dayCompleteMessage(unlockedShop = true): PopupMessage {
  return {
    title: 'Day complete',
    reward: `+${DAY_COINS} coins`,
    text: unlockedShop
      ? 'The shop is now open! Spend your coins there on items that change your days. Some of them unlock new places.'
      : '',
  };
}
