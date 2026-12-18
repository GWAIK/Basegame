import type { Story } from 'inkjs/compiler/Compiler';
import type { Texture } from 'pixi.js';
import type { DialogueBox } from './DialogueBox';
import { isEnding, readInkLine, type InkEffect } from './inkTags';

/** What a key did while a reply is being typed. */
export type TypeResult = 'typed' | 'wrong' | 'sent' | 'back' | 'ignored';

export interface ScriptedLine {
  speaker: string;
  text: string;
}

/**
 * Shows one line at a time.
 * A notice is a fixed list. An Ink knot is stepped from the shared story,
 * so facts set in one knot are still true in the next.
 */
export class DialogueManager {
  private lines: readonly ScriptedLine[] = [];
  private index = 0;
  private active = false;
  private onClose: (() => void) | null = null;
  private story: Story | null = null;
  private onEffect: ((effect: InkEffect) => void) | null = null;
  private onInkDone: ((ending: InkEffect | null) => void) | null = null;
  private pendingEnding: InkEffect | null = null;
  private choosing = false;
  private shownLine = false;
  private portraitToken = 0;
  /** The reply being typed: its index, the words, and how far along. */
  private typing: { index: number; label: string; typed: number } | null = null;

  constructor(
    private readonly box: DialogueBox,
    private readonly loadPortrait: (speaker: string) => Promise<Texture | null>,
  ) {
    this.box.hide();
  }

  get isActive(): boolean {
    return this.active;
  }

  get hasChoices(): boolean {
    return this.choosing;
  }

  /** A reply was picked and is being typed out. Every key goes to typeKey(). */
  get isTyping(): boolean {
    return this.typing !== null;
  }

  /** onClose runs once, when the last line is passed or the dialogue is closed. */
  start(lines: readonly ScriptedLine[], onClose?: () => void): void {
    this.close();
    if (lines.length === 0) {
      onClose?.();
      return;
    }

    this.lines = lines;
    this.index = 0;
    this.active = true;
    this.onClose = onClose ?? null;
    this.showScripted();
  }

  /**
   * Jumps to a knot and shows it one line at a time.
   * The promise resolves with a go, level, or quit tag, or null when the knot ends.
   */
  play(story: Story, knot: string, onEffect: (effect: InkEffect) => void): Promise<InkEffect | null> {
    this.close();
    return new Promise((resolve) => {
      this.story = story;
      this.onEffect = onEffect;
      this.onInkDone = resolve;
      this.shownLine = false;
      this.active = true;
      try {
        story.ChoosePathString(knot, true);
      } catch (error) {
        console.warn(`[ink] ${error instanceof Error ? error.message : String(error)}`);
        this.finishInk(null);
        return;
      }
      this.stepInk();
    });
  }

  /** Screen point, so a click can land on a choice. */
  advance(x = -1, y = -1): void {
    if (!this.active) {
      return;
    }
    if (this.story) {
      this.advanceInk(x, y);
      return;
    }

    this.index += 1;
    if (this.index >= this.lines.length) {
      this.close();
      return;
    }
    this.showScripted();
  }

  /** Moves the red highlight. Wrapping stays inside the list. */
  moveChoice(delta: number): void {
    if (!this.choosing) {
      return;
    }
    this.box.moveSelection(delta);
  }

  /** Picks the highlighted reply: the player now types it out. */
  confirmChoice(): void {
    if (!this.choosing) {
      return;
    }
    this.pick(this.box.selection);
  }

  /** Opens a reply for typing. Choosing only happens once it is typed and Enter is pressed. */
  pick(index: number): void {
    if (!this.choosing || !this.story || this.typing) {
      return;
    }
    const choice = this.story.currentChoices[index];
    if (!choice) {
      return;
    }
    this.typing = { index, label: choice.text, typed: 0 };
    this.box.startTyping(index);
  }

  /**
   * A key while typing, as KeyboardEvent.key. Letters and digits must match, in any case.
   * Spaces and punctuation are forgiving: typing them is optional, and a letter skips over them.
   */
  typeKey(key: string): TypeResult {
    const typing = this.typing;
    if (!typing) {
      return 'ignored';
    }
    const target = typing.label;
    if (key === 'Escape') {
      this.typing = null;
      this.box.stopTyping();
      return 'back';
    }
    if (key === 'Backspace') {
      let typed = typing.typed;
      // Step back over the spaces and punctuation that were filled in for free, then one character.
      while (typed > 0 && !isWordChar(target[typed - 1])) {
        typed -= 1;
      }
      typing.typed = Math.max(0, typed - 1);
      this.box.setTyped(typing.typed, false);
      return 'typed';
    }
    if (key === 'Enter') {
      if (onlyPunctuation(target.slice(typing.typed))) {
        const index = typing.index;
        this.typing = null;
        this.choose(index);
        return 'sent';
      }
      this.box.setTyped(typing.typed, true);
      return 'wrong';
    }
    if (key.length !== 1) {
      return 'ignored';
    }
    let at = typing.typed;
    while (at < target.length && !isWordChar(target[at]) && fold(target[at]) !== fold(key)) {
      at += 1;
    }
    if (at < target.length && fold(target[at]) === fold(key)) {
      typing.typed = at + 1;
      // A finished word pulls in the punctuation right after it, so the line ends clean.
      if (onlyPunctuation(target.slice(typing.typed))) {
        typing.typed = target.length;
      }
      this.box.setTyped(typing.typed, false);
      return 'typed';
    }
    if (!isWordChar(key)) {
      return 'ignored';
    }
    this.box.setTyped(typing.typed, true);
    return 'wrong';
  }

  /** Highlights the reply under the pointer. Returns whether the pointer is on one. */
  hover(x: number, y: number): boolean {
    if (!this.choosing || this.typing) {
      return false;
    }
    const index = this.box.choiceAt(x, y);
    if (index !== null) {
      this.box.highlight(index);
    }
    return index !== null;
  }

  /** 0 is the first choice. */
  choose(index: number): void {
    if (!this.choosing || !this.story) {
      return;
    }
    if (index < 0 || index >= this.story.currentChoices.length) {
      return;
    }
    this.story.ChooseChoiceIndex(index);
    this.choosing = false;
    this.typing = null;
    this.box.setChoices([]);
    this.stepInk();
  }

  close(): void {
    if (this.story) {
      this.finishInk(null);
      return;
    }

    const onClose = this.onClose;
    this.active = false;
    this.lines = [];
    this.index = 0;
    this.onClose = null;
    this.box.hide();
    onClose?.();
  }

  resize(width: number, height: number): void {
    this.box.resize(width, height);
  }

  /** Applies live dialogue styling while a line is on screen. */
  refresh(): void {
    this.box.refresh();
  }

  /** Shows the line, then fills the portrait once its image has loaded. */
  private present(speaker: string, text: string): void {
    this.box.show(speaker, text);
    const token = ++this.portraitToken;
    const name = speaker.trim();
    if (!name) {
      return;
    }
    void this.loadPortrait(name).then((texture) => {
      if (token !== this.portraitToken) {
        return;
      }
      this.box.setPortrait(name, texture);
    });
  }

  private showScripted(): void {
    const line = this.lines[this.index];
    if (!line) {
      this.close();
      return;
    }
    this.present(line.speaker, line.text);
  }

  private advanceInk(x: number, y: number): void {
    if (this.choosing) {
      if (this.typing) {
        return;
      }
      const index = this.box.choiceAt(x, y);
      if (index !== null) {
        this.pick(index);
      }
      return;
    }
    if (this.pendingEnding) {
      const ending = this.pendingEnding;
      this.pendingEnding = null;
      this.finishInk(ending);
      return;
    }
    this.stepInk();
  }

  private stepInk(): void {
    const story = this.story;
    if (!story) {
      return;
    }

    while (story.canContinue) {
      const raw = story.Continue() ?? '';
      const tags = story.currentTags ?? [];
      const line = readInkLine(raw, tags);
      const ending = line.effects.find(isEnding) ?? null;
      for (const effect of line.effects) {
        if (!isEnding(effect)) {
          this.onEffect?.(effect);
        }
      }
      if (line.text.length > 0) {
        this.pendingEnding = ending;
        this.shownLine = true;
        this.present(line.speaker, line.text);
        return;
      }
      if (ending) {
        this.finishInk(ending);
        return;
      }
    }

    const choices = story.currentChoices;
    if (choices.length > 0) {
      this.choosing = true;
      if (!this.shownLine) {
        this.box.show('', '');
      }
      this.box.setChoices(choices.map((choice) => choice.text));
      return;
    }
    this.finishInk(null);
  }

  private finishInk(ending: InkEffect | null): void {
    const done = this.onInkDone;
    this.story = null;
    this.onEffect = null;
    this.onInkDone = null;
    this.pendingEnding = null;
    this.choosing = false;
    this.typing = null;
    this.shownLine = false;
    this.active = false;
    this.box.hide();
    done?.(ending);
  }
}

/** Same letter for typing: any case, and curly quotes count as straight ones. */
function fold(char: string): string {
  return char.toLocaleLowerCase('en-US').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');
}

/** Letters and digits must be typed. Everything else is optional. */
function isWordChar(char: string | undefined): boolean {
  return char !== undefined && /[\p{L}\p{N}]/u.test(char);
}

function onlyPunctuation(rest: string): boolean {
  return [...rest].every((char) => !isWordChar(char));
}
