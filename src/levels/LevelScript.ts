import type { ContentLibrary } from '../content/ContentLibrary';
import type { FocusScreen } from '../focus/FocusScreen';
import type { LookTransition } from '../hud/LookTransition';
import type { StageScene } from '../scenes/StageScene';
import type { GameState } from '../state/GameState';
import type { LevelTimer } from '../timer/LevelTimer';

export type SideArrow = 'arrow-left' | 'arrow-right';

/**
 * What the game lends a level script. A script never reaches into Game itself,
 * so Game stays the same size whatever the number of levels.
 */
export interface LevelContext {
  readonly content: ContentLibrary;
  readonly state: GameState;
  readonly timer: LevelTimer;
  readonly lookTransition: LookTransition;
  readonly focusScreen: FocusScreen;
  /** The open scene, while it belongs to this script's level. */
  readonly scene: StageScene | null;
  /** True while the player is still in this script's level. */
  isHere(): boolean;
  /** The day is closing (fade, last line, store wall). Scripts stay quiet then. */
  readonly sessionEnding: boolean;
  /** Path from content/, such as /shared/audio/glitch.mp3. */
  playSound(path: string, volume?: number): void;
  /** Crossfades the looping bed. Null fades it out. */
  playAmbience(path: string | null, volume?: number, fadeSeconds?: number): void;
  playDialogue(knot: string): Promise<void>;
  shake(intensity?: number, durationMs?: number): void;
  setZoomed(zoomed: boolean): void;
  setCameraLocked(locked: boolean): void;
  /** Abandons the trigger and scene actions still running. */
  cancelActions(): void;
  showSideArrows(): Promise<void>;
  hideSideArrows(): void;
  /**
   * Starts an ending the level runs itself: pause is blocked and the clock stops mattering.
   * Returns a token. Check it with isEnding() after each await.
   */
  beginEnding(): number;
  /** False once something newer (a scene change, the menu) took over. */
  isEnding(token: number): boolean;
  /** The ending was cut short. Pause and the clock work again. */
  abortEnding(): void;
}

/**
 * The part of a level that level.json cannot say: story beats on a clock,
 * a reaction to an Ink event, its own way to end.
 * A script is created each time the player enters its level, so its fields
 * start fresh on every visit. Every hook is optional.
 */
export interface LevelScript {
  /** The clock showed a new second. previous is the one before. */
  timerChange?(remaining: number, previous: number): void;
  /** The clock reached 00:00. Return true when the script ends the level itself. */
  timerComplete?(): boolean;
  /** Every frame while not paused. */
  update?(deltaMS: number): void;
  /** An Ink line tagged `# event: name`. */
  inkEvent?(name: string): void;
  /** A HUD side arrow was clicked. */
  sideArrow?(arrow: SideArrow): void | Promise<void>;
  /** Whether the HUD side arrows belong on screen right now. */
  wantsSideArrows?(): boolean;
}

export type LevelScriptFactory = (context: LevelContext) => LevelScript;
