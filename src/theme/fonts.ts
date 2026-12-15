/**
 * Centralized typography for the whole game. A printed planner: serif titles, plain sans text,
 * typewriter numbers. Loaded from Google Fonts in index.html.
 */
export const GAME_FONTS = {
  /** Body and UI text. The key keeps its old name so callers need not change. */
  cozy: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif',
  /** Titles and speaker names. A soft serif with ink traps, like a printed planner. */
  display: '"Fraunces", Georgia, "Times New Roman", serif',
  /** Timers, eyebrows, counters. */
  mono: '"IBM Plex Mono", ui-monospace, "SF Mono", Menlo, monospace',
} as const;

/** Waits briefly for web fonts so PixiJS Canvas text renders with the loaded font. */
export async function readyGameFonts(): Promise<void> {
  if (!('fonts' in document)) {
    return;
  }
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('600 24px "IBM Plex Sans"'),
        document.fonts.load('700 32px "Fraunces"'),
        document.fonts.load('italic 700 32px "Fraunces"'),
        document.fonts.load('500 48px "IBM Plex Mono"'),
      ]),
      new Promise((resolve) => window.setTimeout(resolve, 1200)),
    ]);
  } catch {
    // Offline or blocked font host falls back to system fonts cleanly.
  }
}
