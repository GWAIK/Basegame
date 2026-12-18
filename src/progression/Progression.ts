import type { ContentLibrary } from '../content/ContentLibrary';
import type { ChapterDef, LevelDef } from '../content/types';
import { meetsAll } from '../state/conditions';
import type { GameState } from '../state/GameState';

/** What Start Focus does next. */
export type FocusPlan =
  | { kind: 'level'; chapter: ChapterDef; level: LevelDef; picker: boolean }
  | { kind: 'blocked'; message: string; glitch: boolean }
  | { kind: 'none' };

const BLOCKED_FALLBACK = 'Not yet.';
/**
 * The chapter a new game starts on. A missing folder falls back to the first chapter.
 * The editor dock (State tab) switches chapters.
 */
export const START_CHAPTER = 'chapter-reboot';

/**
 * Which level Start Focus opens, read from the current chapter's chapter.json.
 * Every finished focus day moves one step down its "levels" list, and the last one repeats.
 * A level whose gates fail stops Start Focus with the gate's message, so buying the
 * shop item it asks for is what moves the story on.
 * All of it lives in GameState, so nothing here needs to change for a new chapter.
 */
export class Progression {
  constructor(
    private readonly state: GameState,
    private readonly content: ContentLibrary,
  ) {}

  get chapter(): ChapterDef | null {
    const id = this.state.text('chapter');
    return (id ? this.content.chapter(id) : null) ?? this.content.chapter(START_CHAPTER) ?? this.content.firstChapter;
  }

  get shopUnlocked(): boolean {
    return this.state.flag('shop.unlocked');
  }

  /** Finished focus days in that chapter. */
  day(chapter: ChapterDef | null = this.chapter): number {
    return chapter ? this.state.number(`day.${chapter.id}`) : 0;
  }

  nextFocus(): FocusPlan {
    const chapter = this.chapter;
    if (!chapter || chapter.levels.length === 0) {
      return { kind: 'none' };
    }
    const index = Math.min(this.day(chapter), chapter.levels.length - 1);
    const entry = chapter.levels[index];
    for (const gate of entry.gates) {
      if (!meetsAll(this.state, gate.requires)) {
        return { kind: 'blocked', message: gate.message ?? BLOCKED_FALLBACK, glitch: gate.glitch };
      }
    }
    const level = this.content.level(entry.levelId);
    return level ? { kind: 'level', chapter, level, picker: entry.picker } : { kind: 'none' };
  }

  /** Records a finished focus day. Returns true the first time the shop unlocks. */
  completeDay(): boolean {
    const chapter = this.chapter;
    if (chapter) {
      this.state.add(`day.${chapter.id}`, 1);
    }
    if (chapter?.shopByStory) {
      // The story opens the shop itself.
      return false;
    }
    const unlockedNow = !this.shopUnlocked;
    this.state.set('shop.unlocked', true);
    return unlockedNow;
  }

  /** The chapter's title card plays the first time Start Focus opens it. */
  needsTitleCard(chapter: ChapterDef): boolean {
    return chapter.titleCard && !this.state.flag(`seen.${chapter.id}`);
  }

  markTitleCardSeen(chapter: ChapterDef): void {
    this.state.set(`seen.${chapter.id}`, true);
  }

  /** The chapter's intro plays on black before the menu, once. */
  needsIntro(chapter: ChapterDef): boolean {
    return chapter.intro !== null && !this.state.flag(`intro.${chapter.id}`);
  }

  markIntroSeen(chapter: ChapterDef): void {
    this.state.set(`intro.${chapter.id}`, true);
  }

  /** The next Start Focus opens this chapter, from its day count. False if it does not exist. */
  startChapter(chapterId: string): boolean {
    if (!this.content.chapter(chapterId)) {
      return false;
    }
    this.state.set('chapter', chapterId);
    return true;
  }
}
