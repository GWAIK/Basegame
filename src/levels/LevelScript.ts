import type { OnboardingPage } from '../onboarding/Onboarding';
import type { ContentLibrary } from '../content/ContentLibrary';
import type { FocusScreen } from '../focus/FocusScreen';
import type { AppActionHandler, AppDoc } from '../app/AppPanel';
import type { LookTransition } from '../hud/LookTransition';
import type { ScreenFx } from '../hud/ScreenFx';
import type { ToastMessage } from '../hud/Toast';
import type { PopupMessage } from '../popup/Popup';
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
  /** Path from content/, such as /shared/audio/click.wav. */
  playSound(path: string, volume?: number): void;
  /** Crossfades the looping bed. Null fades it out. */
  playAmbience(path: string | null, volume?: number, fadeSeconds?: number): void;
  /** keepMusic leaves the music at full volume instead of dipping it under the lines. */
  playDialogue(knot: string, options?: { keepMusic?: boolean }): Promise<void>;
  /** A card over the scene. The clock waits while it is open. Resolves when it is closed. */
  showPopup(message: PopupMessage): Promise<void>;
  /** Full-screen first-run pages: a drawing, a title, a line each. Resolves when the player is through or skips. */
  showOnboarding(pages: readonly OnboardingPage[]): Promise<void>;
  /** A notification sliding down from the top. It does not wait. */
  toast(message: ToastMessage): void;
  /** Iris speaks one line at the bottom of the frame. It does not wait or stop the clock. */
  say(text: string, holdMs?: number): void;
  /** Opens the settings app over the scene. Resolves when it closes. */
  openApp(doc: AppDoc, onAction?: AppActionHandler): Promise<void>;
  /** New pages for the app that is open, such as a value that changed. */
  updateApp(doc: AppDoc): void;
  closeApp(): void;
  /** The page the open app shows, or null. */
  readonly appPage: string | null;
  /** Restores, words on the glass, cuts to black. */
  readonly fx: ScreenFx;
  /** Side of the square frame in pixels, the space pointerDown reports in. */
  readonly frameSide: number;
  /** Loads images ahead, so a later replaceBackground swaps at once. Paths start at content/. */
  preload(paths: readonly string[]): Promise<void>;
  /** The black title card. Resolves once its words have faded. */
  titleCard(title: string, name: string): Promise<void>;
  /** Ends the day the usual way: fade, coins, menu, and the level's summary. */
  endDay(): void;
  /** Leaves for the menu at once, for an ending the script ran itself. */
  goMenu(): Promise<void>;
  shake(intensity?: number, durationMs?: number): void;
  setZoomed(zoomed: boolean): void;
  setCameraLocked(locked: boolean): void;
  /** Abandons the trigger and scene actions still running. */
  cancelActions(): void;
  /** Opens one of this level's locks, as a trigger with { "lock": id } would. */
  openLock(lockId: string): void;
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
  /** The level's first scene is on screen. */
  start?(): void;
  /** A click anywhere while playing, in frame pixels. Return true to keep it from the scene. */
  pointerDown?(x: number, y: number): boolean;
  /** The pointer moved while playing, in frame pixels. Return true to show the hand cursor there. */
  hoverAt?(x: number, y: number): boolean;
  /** A key while playing, before pause. Return true to keep it for the script. */
  keyDown?(code: string): boolean;
  /** The popup shown on the menu after this level's day ends. Null keeps the default one, false shows none. */
  summary?(unlockedShop: boolean): PopupMessage | null | false;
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
