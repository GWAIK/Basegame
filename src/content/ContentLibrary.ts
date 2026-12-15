import { Compiler, CompilerOptions, type Story } from 'inkjs/compiler/Compiler';
import { chapterNumber, chapterTitle, ContentProblems, parseChapter, parseLevel } from './parse';
import type { ActionDef, ChapterDef, LevelDef, LevelLockDef, Requirement, SceneDef } from './types';

/*
 * Everything under content/ is found at build time.
 * Adding a chapter, a level folder, an Ink file, or an image needs no code change.
 *
 * content/chapters/<chapter>/chapter.json        level order and gates
 * content/chapters/<chapter>/levels/<level>/     level.json and its own art
 * content/chapters/<chapter>/story/*.ink         that chapter's knots, included by themselves
 * content/levels-utility/<level>/                levels outside any chapter: menu, test benches
 * Vite rewrites asset URLs, so they work at the site root, in a sub-folder
 * (GitHub Pages), and inside the itch.io player.
 */
const levelFiles = import.meta.glob<unknown>(
  ['/content/levels-utility/*/level.json', '/content/chapters/*/levels/*/level.json'],
  { eager: true, import: 'default' },
);
const chapterFiles = import.meta.glob<unknown>('/content/chapters/*/chapter.json', {
  eager: true,
  import: 'default',
});
const storyFiles = import.meta.glob<string>(['/content/story/**/*.ink', '/content/chapters/*/story/*.ink'], {
  eager: true,
  query: '?raw',
  import: 'default',
});
const CHAPTER_STORY = /^\/content\/chapters\/[^/]+\/story\/[^/]+\.ink$/;
const STORY_FILE = '/content/story/story.ink';
const assetFiles = import.meta.glob<string>(
  '/content/**/*.{png,jpg,jpeg,webp,gif,mp3,ogg,wav,m4a,PNG,JPG,JPEG,WEBP,GIF,MP3,OGG,WAV,M4A}',
  { eager: true, query: '?url', import: 'default' },
);

const CONTENT_ROOT = '/content';
const IMAGE_FILE = /\.(png|jpe?g|webp|gif)$/i;
const SOUND_FILE = /\.(mp3|ogg|wav|m4a)$/i;

export interface PreloadFile {
  url: string;
  kind: 'image' | 'sound';
  /** Characters crop their empty margins. Backgrounds do not. */
  trim: boolean;
}

export class ContentLibrary {
  /** Menu and test levels first, then each chapter's levels in folder order. */
  readonly levels: readonly LevelDef[];
  /** In chapter number order. */
  readonly chapters: readonly ChapterDef[];
  /** Knot names from content/story (story.ink and INCLUDE files). A level calls one with { "dialogue": "level1_stairwell" }. */
  readonly knots: readonly string[];
  /** One story for the whole game, so a fact set in a knot stays true afterwards. */
  readonly story: Story | null;
  /** Readable messages about broken content. Empty when everything loaded. */
  readonly problems: readonly string[];

  private readonly assets: ReadonlyMap<string, string>;

  private constructor(
    levels: LevelDef[],
    chapters: ChapterDef[],
    knots: string[],
    story: Story | null,
    assets: Map<string, string>,
    problems: string[],
  ) {
    this.levels = levels;
    this.chapters = chapters;
    this.knots = knots;
    this.story = story;
    this.assets = assets;
    this.problems = problems;
  }

  static load(): ContentLibrary {
    const problems = new ContentProblems();
    const assets = new Map(Object.entries(assetFiles));

    const { story, knots } = compileStory(problems);

    const levels: LevelDef[] = [];
    for (const [path, raw] of Object.entries(levelFiles)) {
      const level = parseLevel(levelLocation(path), raw, problems);
      if (level) {
        levels.push(level);
      }
    }
    levels.sort(compareLevels);

    if (levels.length === 0) {
      problems.add('content/chapters', 'no level found. Add a chapter folder with levels/<level>/level.json inside');
    }

    const chapters = loadChapters(levels, problems);
    const library = new ContentLibrary(levels, chapters, knots, story, assets, problems.messages);
    library.checkReferences(problems);
    library.checkChapters(problems);
    return library;
  }

  get firstLevel(): LevelDef | null {
    return this.levels[0] ?? null;
  }

  get firstChapter(): ChapterDef | null {
    return this.chapters[0] ?? null;
  }

  /** Exact id: "chapter-1/level-2" or "menu". */
  level(levelId: string): LevelDef | null {
    return this.levels.find((level) => level.id === levelId) ?? null;
  }

  /**
   * A level named from content. "level-2" means that level in the same chapter as from.
   * A full id ("chapter-2/level-0", "menu") works from anywhere.
   */
  resolveLevel(ref: string, from: LevelDef | null): LevelDef | null {
    const exact = this.level(ref);
    if (exact) {
      return exact;
    }
    return from?.chapterId ? this.level(`${from.chapterId}/${ref}`) : null;
  }

  chapter(chapterId: string): ChapterDef | null {
    return this.chapters.find((chapter) => chapter.id === chapterId) ?? null;
  }

  scene(level: LevelDef, sceneId: string): SceneDef | null {
    return level.scenes.find((scene) => scene.id === sceneId) ?? null;
  }

  lock(level: LevelDef, lockId: string): LevelLockDef | null {
    return level.locks.find((lock) => lock.id === lockId) ?? null;
  }

  hasKnot(knot: string): boolean {
    return this.knots.includes(knot);
  }

  /**
   * URL of an asset referenced from a level.
   * "backgrounds/room.webp" is inside the level folder. "/shared/audio/room.wav" is from content/.
   */
  assetUrl(levelId: string, path: string): string | null {
    return this.assets.get(assetKey(this.levelDir(levelId), path)) ?? null;
  }

  /** URL of an asset whose path starts at content/, such as a dialogue voice line. */
  contentAssetUrl(path: string): string | null {
    return this.assets.get(contentKey(path)) ?? null;
  }

  /**
   * Portrait for a dialogue speaker.
   * "Iris" resolves to content/shared/portraits/iris.webp (png, jpg, and jpeg too).
   */
  portraitUrl(speaker: string): string | null {
    const name = speaker.trim().toLowerCase();
    if (!name || name.includes('/') || name.includes('\\')) {
      return null;
    }
    for (const ext of ['webp', 'png', 'jpg', 'jpeg']) {
      const key = `/content/shared/portraits/${name}.${ext}`;
      const url = this.assets.get(key) ?? this.assetIgnoringCase(key);
      if (url) {
        return url;
      }
    }
    return null;
  }

  /**
   * Every image and sound, as the URL the build will fetch.
   * Characters are trimmed. Backgrounds and portraits keep the full frame.
   */
  preloadFiles(): readonly PreloadFile[] {
    const files: PreloadFile[] = [];
    for (const [key, url] of this.assets) {
      if (IMAGE_FILE.test(key)) {
        files.push({ url, kind: 'image', trim: key.includes('/characters/') });
      } else if (SOUND_FILE.test(key)) {
        files.push({ url, kind: 'sound', trim: false });
      }
    }
    files.sort((a, b) => a.url.localeCompare(b.url));
    return files;
  }

  /** Image paths starting at content/, such as /shared/characters/ticket.webp. */
  images(): readonly string[] {
    const paths: string[] = [];
    for (const key of this.assets.keys()) {
      if (!/\.(png|jpe?g|webp|gif)$/i.test(key)) {
        continue;
      }
      paths.push(key.startsWith('/content/') ? key.slice('/content'.length) : key);
    }
    paths.sort((a, b) => a.localeCompare(b));
    return paths;
  }

  private checkReferences(problems: ContentProblems): void {
    for (const level of this.levels) {
      const file = level.file;
      if (level.ambience) {
        this.checkAsset(level.id, level.ambience.file, `${file} → ambience.file`, problems);
      }
      for (const lock of level.locks) {
        this.checkLock(level, lock, `${file} → locks.${lock.id}`, problems);
      }
      for (const scene of level.scenes) {
        const where = `${file} → scenes.${scene.id}`;
        if (scene.background) {
          this.checkAsset(level.id, scene.background, `${where}.background`, problems);
        }
        if (scene.ambience) {
          this.checkAsset(level.id, scene.ambience.file, `${where}.ambience.file`, problems);
        }
        scene.characters.forEach((character, index) => {
          this.checkAsset(level.id, character.image, `${where}.characters[${index}].image`, problems);
        });
        if (scene.dialogue && !this.hasKnot(scene.dialogue)) {
          problems.add(where, `dialogue "${scene.dialogue}" is not a knot in content/story`);
        }
        scene.onEnter.forEach((action, index) => {
          this.checkAction(level, action, `${where}.onEnter[${index}]`, problems);
        });
        scene.triggers.forEach((trigger, triggerIndex) => {
          this.checkRequires(level, trigger.requires, `${where}.triggers[${triggerIndex}].requires`, problems);
          if (trigger.once && trigger.actions.some((action) => action.type === 'lock')) {
            problems.add(
              `${where}.triggers[${triggerIndex}]`,
              'opens a lock but disappears after one click. Set "once": false so the player can come back. A solved lock hides it by itself',
            );
          }
          trigger.actions.forEach((action, actionIndex) => {
            this.checkAction(
              level,
              action,
              `${where}.triggers[${triggerIndex}].actions[${actionIndex}]`,
              problems,
            );
          });
        });
      }
    }
  }

  private checkLock(level: LevelDef, lock: LevelLockDef, where: string, problems: ContentProblems): void {
    if (lock.panel) {
      this.checkAsset(level.id, lock.panel, `${where}.panel`, problems);
    }
    for (const [moment, cue] of Object.entries(lock.sounds)) {
      if (cue) {
        this.checkAsset(level.id, cue.file, `${where}.sounds.${moment}`, problems);
      }
    }
    lock.onSolved.forEach((action, index) => {
      this.checkAction(level, action, `${where}.onSolved[${index}]`, problems);
    });
  }

  private checkAction(level: LevelDef, action: ActionDef, where: string, problems: ContentProblems): void {
    if (action.type === 'lock' && !level.locks.some((lock) => lock.id === action.lockId)) {
      problems.add(where, `lock "${action.lockId}" is not one of this level's "locks"`);
      return;
    }
    if (action.type === 'sound') {
      this.checkAsset(level.id, action.file, `${where}.sound`, problems);
      return;
    }
    if (action.type === 'dialogue' && !this.hasKnot(action.id)) {
      problems.add(where, `dialogue "${action.id}" is not a knot in content/story`);
      return;
    }
    if (action.type === 'go' && !level.scenes.some((scene) => scene.id === action.sceneId)) {
      problems.add(where, `"go" is "${action.sceneId}", which is not a scene in this level`);
      return;
    }
    if (action.type === 'level' && !this.resolveLevel(action.levelId, level)) {
      problems.add(
        where,
        `level "${action.levelId}" not found. Use a level of this chapter ("level-2"), or a full id ("chapter-2/level-0", "menu")`,
      );
      return;
    }
    if (action.type === 'chapter' && !this.chapter(action.chapterId)) {
      problems.add(where, `chapter "${action.chapterId}" not found in content/chapters`);
    }
  }

  /** A lock key must name a lock that exists, or it can never be true. */
  private checkRequires(
    level: LevelDef,
    requires: readonly Requirement[],
    where: string,
    problems: ContentProblems,
  ): void {
    for (const requirement of requires) {
      if (!requirement.key.startsWith('lock.')) {
        continue;
      }
      const name = requirement.key.slice('lock.'.length);
      const slash = name.lastIndexOf('/');
      const owner = slash === -1 ? level : this.level(name.slice(0, slash));
      const lockId = slash === -1 ? name : name.slice(slash + 1);
      if (!owner || !owner.locks.some((lock) => lock.id === lockId)) {
        problems.add(where, `"${requirement.key}" names no lock. Write lock.<level id>/<lock id>, such as lock.${level.id}/door`);
      }
    }
  }

  private checkChapters(problems: ContentProblems): void {
    for (const chapter of this.chapters) {
      if (chapter.intro && !this.hasKnot(chapter.intro)) {
        problems.add(`${chapter.file} → intro`, `dialogue "${chapter.intro}" is not a knot in content/story`);
      }
      chapter.levels.forEach((entry, index) => {
        if (!this.level(entry.levelId)) {
          problems.add(
            `${chapter.file} → levels[${index}]`,
            `level "${entry.levelId.slice(chapter.id.length + 1)}" has no folder in content/chapters/${chapter.id}/levels`,
          );
        }
      });
      for (const level of this.levels) {
        if (level.chapterId === chapter.id && !chapter.levels.some((entry) => entry.levelId === level.id)) {
          problems.add(chapter.file, `"${level.localId}" is not listed in "levels". Start Focus never opens it`);
        }
      }
    }
  }

  private levelDir(levelId: string): string {
    return this.level(levelId)?.dir ?? `${CONTENT_ROOT}/levels-utility/${levelId}`;
  }

  private checkAsset(levelId: string, path: string, where: string, problems: ContentProblems): void {
    this.checkKey(assetKey(this.levelDir(levelId), path), where, problems);
  }

  private assetIgnoringCase(key: string): string | null {
    const lower = key.toLowerCase();
    for (const [candidate, url] of this.assets) {
      if (candidate.toLowerCase() === lower) {
        return url;
      }
    }
    return null;
  }

  private checkKey(key: string, where: string, problems: ContentProblems): void {
    if (this.assets.has(key)) {
      return;
    }

    const lower = key.toLowerCase();
    const sameButCase = [...this.assets.keys()].find((candidate) => candidate.toLowerCase() === lower);
    const hint = sameButCase
      ? `. Letter case differs: the file is ${displayPath(sameButCase)} (itch.io is case-sensitive)`
      : '';
    problems.add(where, `file not found: ${displayPath(key)}${hint}`);
  }
}

function assetKey(levelDir: string, path: string): string {
  const clean = path.trim().replace(/^\.\//, '');
  if (clean.startsWith('/')) {
    return `${CONTENT_ROOT}${clean}`;
  }
  return `${levelDir}/${clean}`;
}

/** /content/chapters/chapter-1/levels/level-2/level.json → id "chapter-1/level-2". */
function levelLocation(path: string) {
  const dir = path.slice(0, path.lastIndexOf('/'));
  const parts = path.split('/');
  const localId = parts[parts.length - 2];
  const inChapter = parts[2] === 'chapters';
  const chapterId = inChapter ? parts[3] : null;
  return {
    id: chapterId ? `${chapterId}/${localId}` : localId,
    localId,
    chapterId,
    dir,
    file: displayPath(path),
  };
}

/** Levels outside chapters first, then chapter 1, chapter 2, and so on. */
function compareLevels(a: LevelDef, b: LevelDef): number {
  if (a.chapterId !== b.chapterId) {
    if (a.chapterId === null) {
      return -1;
    }
    if (b.chapterId === null) {
      return 1;
    }
    return chapterNumber(a.chapterId) - chapterNumber(b.chapterId)
      || a.chapterId.localeCompare(b.chapterId);
  }
  return a.localId.localeCompare(b.localId, undefined, { numeric: true });
}

/**
 * One chapter per folder in content/chapters. A folder without chapter.json
 * still plays its levels in folder order, and the red box says so.
 */
function loadChapters(levels: readonly LevelDef[], problems: ContentProblems): ChapterDef[] {
  const ids = new Set(levels.flatMap((level) => (level.chapterId ? [level.chapterId] : [])));
  const parsed = new Map<string, ChapterDef>();
  for (const [path, raw] of Object.entries(chapterFiles)) {
    const id = parentFolder(path);
    ids.add(id);
    const chapter = parseChapter(id, displayPath(path), raw, problems);
    if (chapter) {
      parsed.set(id, chapter);
    }
  }
  const chapters: ChapterDef[] = [];
  for (const id of ids) {
    const chapter = parsed.get(id);
    if (chapter) {
      chapters.push(chapter);
      continue;
    }
    const file = `content/chapters/${id}/chapter.json`;
    if (!Object.keys(chapterFiles).some((path) => parentFolder(path) === id)) {
      problems.add(file, 'missing. The chapter plays its levels in folder order until it exists');
    }
    chapters.push({
      id,
      number: chapterNumber(id),
      title: chapterTitle(id),
      name: '',
      intro: null,
      titleCard: true,
      shopByStory: false,
      file,
      levels: levels
        .filter((level) => level.chapterId === id)
        .map((level) => ({ levelId: level.id, gates: [] })),
    });
  }
  chapters.sort((a, b) => a.number - b.number || a.id.localeCompare(b.id));
  return chapters;
}

function contentKey(path: string): string {
  const clean = path.trim().replace(/^\.\//, '');
  if (clean.startsWith('/')) {
    return `${CONTENT_ROOT}${clean}`;
  }
  return `${CONTENT_ROOT}/${clean}`;
}

function displayPath(key: string): string {
  return key.replace(/^\//, '');
}

function compileStory(problems: ContentProblems): { story: Story | null; knots: string[] } {
  const source = storyFiles[STORY_FILE];
  if (source === undefined) {
    problems.add('content/story/story.ink', 'missing. Dialogues are knots in this file');
    return { story: null, knots: [] };
  }

  const files = new Map(Object.entries(storyFiles));
  // Each chapter's story folder is included by itself, so a new chapter or level file needs no INCLUDE line.
  const chapterIncludes = [...files.keys()]
    .filter((path) => CHAPTER_STORY.test(path))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((path) => `INCLUDE ${path}`);
  const compiler = new Compiler(
    [...chapterIncludes, source].join('\n'),
    new CompilerOptions('story.ink', [], false, null, {
      ResolveInkFilename: (filename) => storyPath(filename),
      LoadInkFileContents: (filename) => {
        const path = storyPath(filename);
        const text = files.get(path);
        if (text === undefined) {
          problems.add('content/story/story.ink', `INCLUDE not found: ${filename}`);
          return '';
        }
        return text;
      },
    }),
  );

  let story: Story | null = null;
  try {
    story = compiler.Compile();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (compiler.errors.length === 0) {
      problems.add('content/story/story.ink', message);
    }
  }
  for (const message of compiler.errors) {
    problems.add('content/story/story.ink', message);
  }
  for (const message of compiler.warnings) {
    problems.add('content/story/story.ink', message);
  }
  if (!story) {
    return { story: null, knots: [] };
  }

  story.onError = (message) => {
    console.warn(`[ink] ${message}`);
  };
  return { story, knots: knotNames(story) };
}

function storyPath(filename: string): string {
  const clean = filename.replace(/\\/g, '/').replace(/^\.\//, '');
  if (clean.startsWith('/content/')) {
    return clean;
  }
  return `/content/story/${clean}`;
}

function knotNames(story: Story): string[] {
  return [...story.mainContentContainer.namedContent.keys()]
    .filter((name) => name.length > 0 && !name.includes(' '))
    .sort();
}

function parentFolder(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 2];
}
