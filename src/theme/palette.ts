import type { Graphics } from 'pixi.js';

/**
 * The game's look, in one place: a printed paper planner.
 * Off-white paper, near-black ink, a red pen for marks, and a yellow highlighter.
 *
 * The rule the whole game follows: YELLOW MEANS YOU CAN CLICK IT.
 * The highlighter is the only yellow. Buttons, picked replies, side arrows, the tappable clock.
 * Nothing else is yellow, so a level designer only has to paint a thing yellow to say "touch me".
 *
 * Shapes are printed, not glossy: small corners, a 2px ink outline, and a hard offset
 * shadow instead of a blur. Words on yellow are always ink, never white.
 */
export const COLOR = {
  // Paper.
  paper: 0xf6f3ec,
  /** Hovered rows, sunk wells. */
  paperDim: 0xece7dc,
  /** Light rules between rows, the notebook grid. */
  line: 0xd9d2c4,
  lineSoft: 0xe6e0d4,

  // Ink.
  ink: 0x1c1a17,

  // The highlighter: clickables only.
  action: 0xffe14d,
  actionHot: 0xffd21a,
  /** Pale highlighter: a clickable line of text, a hovered row. */
  actionSoft: 0xfff3b0,
  /** A clickable that cannot be used right now. */
  actionOff: 0xe4ded2,

  // Red pen: marks that are not clickable (rules, numbers, coins, stamps).
  accent: 0xd93a2b,
  accentSoft: 0xf6dcd6,

  danger: 0xd93a2b,
  dangerHot: 0xb92c1f,
  good: 0x2f7d4f,
  goodSoft: 0xdcebdd,

  // Night side: dark plates, the horror chapter, the pause menu.
  night: 0x141311,
  alarm: 0xe10600,
  /** Iris's own color over the scene (her name, her gauge). Never a button. */
  speaker: 0xf4a27c,
} as const;

/** The same colors as CSS strings, for Text fills. */
export const CSS = {
  ink: '#1c1a17',
  inkSoft: '#4a463f',
  muted: '#857e72',
  faint: '#b3ac9f',
  /** Text on dark screens. */
  onDark: '#f3efe6',
  white: '#fbf9f4',
  action: '#ffe14d',
  accent: '#d93a2b',
  speaker: '#f4a27c',
  danger: '#d93a2b',
  good: '#2f7d4f',
  goodDark: '#24603c',
} as const;

/** Corner of printed shapes. */
export const RADIUS = 5;
/** Offset of the hard shadow under a button. */
export const SHADOW = 3;
export const OUTLINE = 2;

/**
 * A primary clickable: hard ink shadow, highlighter face, ink outline.
 * Under the pointer it sinks onto its shadow, like a pressed key.
 */
export function drawActionButton(
  graphics: Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  _radius: number,
  hot: boolean,
): Graphics {
  const sink = hot ? SHADOW - 1 : 0;
  graphics.roundRect(x + SHADOW, y + SHADOW, width, height, RADIUS).fill({ color: COLOR.ink });
  graphics
    .roundRect(x + sink, y + sink, width, height, RADIUS)
    .fill({ color: hot ? COLOR.actionHot : COLOR.action })
    .stroke({ color: COLOR.ink, width: OUTLINE });
  return graphics;
}

/**
 * A secondary clickable (close, back, keys, small icons): paper face, ink outline,
 * and a highlighter shadow, so it still reads as yellow = clickable. Yellow face under the pointer.
 * Draws a rectangle, or a circle when round is true (x, y is the top-left of its box either way).
 */
export function drawActionOutline(
  graphics: Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  hot: boolean,
  round = false,
): Graphics {
  const shape = (dx: number, dy: number) =>
    round
      ? graphics.circle(x + width / 2 + dx, y + height / 2 + dy, Math.min(width, height) / 2)
      : graphics.roundRect(x + dx, y + dy, width, height, Math.min(RADIUS, height / 2));
  shape(SHADOW, SHADOW).fill({ color: COLOR.action }).stroke({ color: COLOR.ink, width: OUTLINE });
  shape(0, 0)
    .fill({ color: hot ? COLOR.action : COLOR.paper })
    .stroke({ color: COLOR.ink, width: OUTLINE });
  return graphics;
}

/** A destructive button: red face, printed the same way as the yellow ones. */
export function drawDangerButton(
  graphics: Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  hot: boolean,
): Graphics {
  const sink = hot ? SHADOW - 1 : 0;
  graphics.roundRect(x + SHADOW, y + SHADOW, width, height, RADIUS).fill({ color: COLOR.ink });
  graphics
    .roundRect(x + sink, y + sink, width, height, RADIUS)
    .fill({ color: hot ? COLOR.dangerHot : COLOR.danger })
    .stroke({ color: COLOR.ink, width: OUTLINE });
  return graphics;
}

/** A paper card: hard ink shadow, paper face, ink outline. */
export function drawCard(graphics: Graphics, x: number, y: number, width: number, height: number, shadow = 6): Graphics {
  graphics.roundRect(x + shadow, y + shadow, width, height, RADIUS + 1).fill({ color: COLOR.ink });
  graphics
    .roundRect(x, y, width, height, RADIUS + 1)
    .fill({ color: COLOR.paper })
    .stroke({ color: COLOR.ink, width: OUTLINE });
  return graphics;
}
