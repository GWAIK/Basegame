import type { LockDef } from '../lock/types';

/** A value kept in the game state: a flag, a count, or a word. */
export type StateValue = boolean | number | string;

export type CompareOp = '==' | '!=' | '>' | '>=' | '<' | '<=';

/**
 * One test on the game state, such as "item.wireless-mouse" == true.
 * A key that was never set reads as false, 0, or "" to match the expected value.
 */
export interface Requirement {
  key: string;
  op: CompareOp;
  value: StateValue;
}

/**
 * How a level's clock runs.
 * countdown is the shared minute. racing is the huge red clock. none hides it.
 */
export type TimerKind = 'countdown' | 'racing' | 'none';

/**
 * width stretches the image to the left and right edges and crops the top and bottom.
 * height stretches it to the top and bottom edges and crops the sides.
 * cover fills the view and crops whichever side overflows.
 * contain keeps the whole image visible, at a uniform scale.
 */
export type SceneFit = 'width' | 'height' | 'cover' | 'contain';

/** x and y are the character's center, in pixels of the background image. */
export interface CharacterDef {
  image: string;
  x: number;
  y: number;
  scale: number;
}

/** A looping bed. Volume is from 0 to 1. */
export interface AudioCue {
  file: string;
  volume: number;
}

/**
 * One step a scene or a trigger can run.
 * sound starts and does not wait. dialogue waits until it closes.
 * go, level, and quit end the list. dev toggles the debug tools.
 * fullscreen switches between the window and the whole screen.
 * shop opens the menu shop.
 * focus opens the black minute screen, then a short monologue, then the level.
 * lock opens that combination lock of the level, then ends the list. A solved lock does nothing.
 * set writes values into the game state. Triggers and chapter gates read them with "requires".
 * chapter makes that chapter the current one. The next Start Focus opens it, after its title card.
 */
export type ActionDef =
  | { type: 'sound'; file: string; volume: number }
  | { type: 'dialogue'; id: string }
  | { type: 'go'; sceneId: string }
  | { type: 'level'; levelId: string }
  | { type: 'shake'; intensity: number; durationMs: number }
  | { type: 'quit' }
  | { type: 'dev' }
  | { type: 'fullscreen' }
  | { type: 'shop' }
  | { type: 'focus' }
  | { type: 'lock'; lockId: string }
  | { type: 'set'; values: Readonly<Record<string, StateValue>> }
  | { type: 'chapter'; chapterId: string };

/**
 * A click box. x and y are its center, in pixels of the background.
 * A click runs its actions. A label draws a button; without one the box stays invisible.
 * once removes the box after that click. The editor dock (Shift+F6) can draw every box.
 */
export interface TriggerDef {
  id: string;
  /** Drawn as a button. Null keeps the box invisible. */
  label: string | null;
  /** True removes the box after it runs. False leaves it in place. */
  once: boolean;
  /** The box only shows while every test passes. Empty always shows it. */
  requires: readonly Requirement[];
  x: number;
  y: number;
  width: number;
  height: number;
  actions: readonly ActionDef[];
}

/** A line of text placed on a scene. x and y are its center, in pixels of the background. */
export interface TextDef {
  text: string;
  x: number;
  y: number;
  size: number;
}

export interface SceneDef {
  id: string;
  name: string;
  fit: SceneFit;
  background: string | null;
  characters: readonly CharacterDef[];
  /** Played when the scene opens, before onEnter. */
  dialogue: string | null;
  /** Replaces the level ambience while this scene is open. */
  ambience: AudioCue | null;
  onEnter: readonly ActionDef[];
  triggers: readonly TriggerDef[];
  texts: readonly TextDef[];
  /** False holds the camera still, so a menu does not slide under the pointer. */
  look: boolean;
}

/** A lock placed in a level. onSolved runs once the solved panel has closed. */
export interface LevelLockDef extends LockDef {
  onSolved: readonly ActionDef[];
}

export interface LevelDef {
  /**
   * Unique across the game. "chapter-1/level-2" for a level inside a chapter,
   * the folder name ("menu") for a level in content/levels-utility.
   */
  id: string;
  /** The folder name, such as "level-2". Unique inside its chapter. */
  localId: string;
  /** The chapter folder name, or null for the menu and test levels in content/levels-utility. */
  chapterId: string | null;
  /** Folder that relative asset paths start from, such as /content/chapters/chapter-1/levels/level-2. */
  dir: string;
  /** level.json path, for error messages. */
  file: string;
  name: string;
  /** Name in the debug tools, with its chapter: "Chapter 1 · Level 2". */
  label: string;
  timer: TimerKind;
  startScene: string;
  /** Looping bed for every scene that does not set its own. */
  ambience: AudioCue | null;
  scenes: readonly SceneDef[];
  /** Combination locks a trigger can open with { "lock": "id" }. */
  locks: readonly LevelLockDef[];
}


/** A test before a chapter level opens. message is the popup when it fails. */
export interface ChapterGate {
  requires: readonly Requirement[];
  message: string | null;
  /** Show the message as big glitching words on black instead of a card. */
  glitch: boolean;
}

/** One entry of chapter.json "levels". levelId is the full id, such as "chapter-1/level-1". */
export interface ChapterLevelDef {
  levelId: string;
  /** Checked in order. The first one that fails stops Start Focus with its message. */
  gates: readonly ChapterGate[];
  /** false: Start Focus opens the level at once, with no title card and no timer picker. */
  picker: boolean;
}

export interface ChapterDef {
  /** The folder name, such as "chapter-1". */
  id: string;
  number: number;
  /** Small line on the title card: "Chapter 1". */
  title: string;
  /** Big line on the title card. */
  name: string;
  /**
   * Knot played on black before the menu, the first time the game opens on this chapter.
   * null when the chapter has none.
   */
  intro: string | null;
  /** False skips the "Chapter N" card, for a chapter that must not look like a game yet. */
  titleCard: boolean;
  /**
   * True: finishing a day does not open the shop. A level script opens it
   * (state "shop.unlocked") when the story asks for it.
   */
  shopByStory: boolean;
  file: string;
  /**
   * In play order. Each finished focus day moves one step forward,
   * and the last level repeats once it is reached.
   */
  levels: readonly ChapterLevelDef[];
}
