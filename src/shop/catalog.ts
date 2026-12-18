export type ShopKind = 'special' | 'utility' | 'decor' | 'map';

export const WIRELESS_MOUSE_ID = 'wireless-mouse';
export const NIGHT_STUDY_ID = 'night-study';
export const KEY_ID = 'key';
export const MEMORY_PLUS_ID = 'memory-plus';
export const NIGHT_MODE_ID = 'night-mode';

export interface ShopItem {
  id: string;
  kind: ShopKind;
  name: string;
  /** Coins. 0 means it comes with the room. */
  price: number;
  blurb: string;
  /** Only sold while this chapter is the current one. Leave it out to sell it everywhere. */
  chapter?: string;
  /**
   * Hidden until this many focus days of its chapter are done, so the story asks for it first.
   * Needs chapter.
   */
  afterDays?: number;
  /** Hidden until this other item is bought. */
  afterItem?: string;
  /** Hidden until this state flag is set by the story, such as "rb.developer". */
  afterFlag?: string;
  /**
   * Popup after buying it. The shop closes first, so the player reads it on the menu.
   * Leave it out to stay in the shop.
   */
  boughtMessage?: string;
}

/**
 * Special items, utilities, and maps. Decor is empty for now; the shop shows Coming soon.
 * Buying one sets "item.<id>" in the game state. chapter.json gates read it, so a new
 * item that unlocks a level needs no code: add it here and name it in that level's gate.
 */
export const SHOP_ITEMS: readonly ShopItem[] = [
  {
    id: WIRELESS_MOUSE_ID,
    kind: 'special',
    chapter: 'chapter-1',
    name: 'Wireless mouse',
    price: 10,
    blurb: 'Special item. Lets you interact with the world.',
    boughtMessage: 'You can now interact with the world using your mouse.',
  },
  {
    id: MEMORY_PLUS_ID,
    kind: 'special',
    chapter: 'chapter-reboot',
    name: 'Memory+',
    price: 20,
    afterDays: 2,
    blurb: 'Your companion remembers every session you share.',
    boughtMessage: 'Memory+ is on. Iris will remember every session you share.',
  },
  {
    // The beta map that developer mode (session 3) opens.
    id: NIGHT_MODE_ID,
    kind: 'map',
    chapter: 'chapter-reboot',
    name: 'Night (beta)',
    price: 10,
    afterDays: 3,
    afterItem: MEMORY_PLUS_ID,
    afterFlag: 'rb.developer',
    blurb: 'Beta. The same house, after dark. May be unstable.',
    boughtMessage: 'Night (beta) is on. Your next session starts after dark.',
  },
  { id: KEY_ID, kind: 'utility', chapter: 'chapter-1', name: 'Key', price: 30, blurb: 'Opens something. You will know what.' },
  { id: 'day-study', kind: 'map', name: 'Day study', price: 0, blurb: 'The room you already know.' },
  { id: NIGHT_STUDY_ID, kind: 'map', chapter: 'chapter-1', name: 'Night study', price: 20, blurb: 'The same desk, after dark.' },
  { id: 'rainy-window', kind: 'map', name: 'Rainy window', price: 180, blurb: 'Glass, weather, and quiet.' },
  { id: 'rooftop', kind: 'map', name: 'Rooftop', price: 220, blurb: 'Open air above the street.' },
];

export const STARTER_OWNED = ['day-study'] as const;

export function shopItem(id: string): ShopItem | null {
  return SHOP_ITEMS.find((item) => item.id === id) ?? null;
}
