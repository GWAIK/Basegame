import { LOCK_CONFIG, LOCK_DEFAULT_SOUNDS } from '../lock/LockConfig';
import type { LockSounds } from '../lock/types';
import type {
  ActionDef,
  AudioCue,
  ChapterDef,
  ChapterGate,
  ChapterLevelDef,
  CharacterDef,
  CompareOp,
  Requirement,
  StateValue,
  TextDef,
  TimerKind,
  TriggerDef,
  LevelDef,
  LevelLockDef,
  SceneDef,
  SceneFit,
} from './types';

/**
 * Turns raw JSON into definitions.
 * Each problem is reported with its file and field, and a usable default is kept
 * where possible, so one typo does not stop the whole game from loading.
 */
export class ContentProblems {
  readonly messages: string[] = [];

  add(where: string, message: string): void {
    this.messages.push(`${where}: ${message}`);
  }
}

type Json = Record<string, unknown>;

const LEVEL_KEYS = ['$schema', 'name', 'startScene', 'timer', 'scenes', 'ambience', 'locks'];
const CHAPTER_KEYS = ['$schema', 'name', 'intro', 'titleCard', 'shopByStory', 'levels'];
const CHAPTER_LEVEL_KEYS = ['id', 'gates'];
const GATE_KEYS = ['requires', 'message', 'glitch'];
const TIMERS: readonly TimerKind[] = ['countdown', 'racing', 'none'];
const COMPARE_OPS: readonly CompareOp[] = ['==', '!=', '>', '>=', '<', '<='];
const SCENE_KEYS = [
  'name',
  'fit',
  'look',
  'background',
  'characters',
  'dialogue',
  'ambience',
  'onEnter',
  'triggers',
  'texts',
];
const CHARACTER_KEYS = ['image', 'x', 'y', 'scale'];
const CUE_KEYS = ['file', 'volume'];
const TRIGGER_KEYS = ['id', 'label', 'once', 'requires', 'x', 'y', 'width', 'height', 'actions'];
const TEXT_KEYS = ['text', 'x', 'y', 'size'];
const SHAKE_KEYS = ['intensity', 'duration'];
const LOCK_KEYS = ['title', 'values', 'combination', 'start', 'panel', 'sounds', 'onSolved'];
const LOCK_SOUND_KEYS = ['change', 'solve', 'open', 'close'] as const;
const ACTION_KINDS = [
  'sound',
  'dialogue',
  'go',
  'level',
  'shake',
  'quit',
  'dev',
  'fullscreen',
  'shop',
  'focus',
  'lock',
  'set',
  'chapter',
] as const;
const DEFAULT_TEXT_SIZE = 32;
const FITS: readonly SceneFit[] = ['width', 'height', 'cover', 'contain'];
const DEFAULT_SHAKE_INTENSITY = 10;
const DEFAULT_SHAKE_MS = 300;

/** Where a level.json was found. The id and asset folder come from its path. */
export interface LevelLocation {
  id: string;
  localId: string;
  chapterId: string | null;
  dir: string;
  file: string;
}

/** "chapter-12" is chapter 12. A folder without a number sorts last. */
export function chapterNumber(chapterId: string): number {
  const match = chapterId.match(/(\d+)$/);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

export function chapterTitle(chapterId: string): string {
  const number = chapterNumber(chapterId);
  return number === Number.MAX_SAFE_INTEGER ? chapterId : `Chapter ${number}`;
}

export function parseLevel(
  location: LevelLocation,
  raw: unknown,
  problems: ContentProblems,
): LevelDef | null {
  const { id, file } = location;
  if (!isObject(raw)) {
    problems.add(file, 'expected an object');
    return null;
  }
  checkKeys(raw, LEVEL_KEYS, file, problems);

  const rawScenes = raw.scenes;
  if (!isObject(rawScenes) || Object.keys(rawScenes).length === 0) {
    problems.add(file, '"scenes" needs at least one scene');
    return null;
  }

  const scenes: SceneDef[] = [];
  for (const [sceneId, rawScene] of Object.entries(rawScenes)) {
    const scene = parseScene(sceneId, rawScene, `${file} → scenes.${sceneId}`, problems);
    if (scene) {
      scenes.push(scene);
    }
  }
  if (scenes.length === 0) {
    return null;
  }

  let startScene = optionalString(raw, 'startScene', file, problems) ?? scenes[0].id;
  if (!scenes.some((scene) => scene.id === startScene)) {
    problems.add(file, `"startScene" is "${startScene}", which is not one of the scenes`);
    startScene = scenes[0].id;
  }

  const name = optionalString(raw, 'name', file, problems) ?? location.localId;
  return {
    id,
    localId: location.localId,
    chapterId: location.chapterId,
    dir: location.dir,
    file,
    name,
    label: location.chapterId ? `${chapterTitle(location.chapterId)} · ${name}` : name,
    timer: parseTimer(raw.timer, location.chapterId ? 'countdown' : 'none', file, problems),
    startScene,
    ambience: parseCue(raw.ambience, `${file} → ambience`, problems),
    scenes,
    locks: parseLocks(raw.locks, `${file} → locks`, problems),
  };
}

function parseScene(
  id: string,
  raw: unknown,
  where: string,
  problems: ContentProblems,
): SceneDef | null {
  if (!isObject(raw)) {
    problems.add(where, 'expected an object');
    return null;
  }
  checkKeys(raw, SCENE_KEYS, where, problems);

  let fit: SceneFit = 'cover';
  if (raw.fit !== undefined) {
    if (FITS.includes(raw.fit as SceneFit)) {
      fit = raw.fit as SceneFit;
    } else {
      problems.add(where, `"fit" must be ${FITS.map((value) => `"${value}"`).join(' or ')}`);
    }
  }

  const characters: CharacterDef[] = [];
  if (raw.characters !== undefined) {
    if (Array.isArray(raw.characters)) {
      raw.characters.forEach((rawCharacter, index) => {
        const character = parseCharacter(rawCharacter, `${where}.characters[${index}]`, problems);
        if (character) {
          characters.push(character);
        }
      });
    } else {
      problems.add(where, '"characters" must be a list');
    }
  }

  return {
    id,
    name: optionalString(raw, 'name', where, problems) ?? id,
    fit,
    look: readBool(raw, 'look', true, where, problems),
    background: optionalString(raw, 'background', where, problems),
    characters,
    dialogue: optionalString(raw, 'dialogue', where, problems),
    ambience: parseCue(raw.ambience, `${where}.ambience`, problems),
    onEnter: parseActions(raw.onEnter, `${where}.onEnter`, problems),
    triggers: parseTriggers(raw.triggers, `${where}.triggers`, problems),
    texts: parseTexts(raw.texts, `${where}.texts`, problems),
  };
}

function parseCharacter(
  raw: unknown,
  where: string,
  problems: ContentProblems,
): CharacterDef | null {
  if (!isObject(raw)) {
    problems.add(where, 'expected an object');
    return null;
  }
  checkKeys(raw, CHARACTER_KEYS, where, problems);

  const image = optionalString(raw, 'image', where, problems);
  const x = requiredNumber(raw, 'x', where, problems);
  const y = requiredNumber(raw, 'y', where, problems);
  if (image === null) {
    problems.add(where, '"image" is required');
  }
  if (image === null || x === null || y === null) {
    return null;
  }

  let scale = 1;
  if (raw.scale !== undefined) {
    if (typeof raw.scale === 'number' && raw.scale > 0) {
      scale = raw.scale;
    } else {
      problems.add(where, '"scale" must be a number above 0');
    }
  }

  return { image, x, y, scale };
}

/** Absent cue stays null. A present cue that cannot be read stays null too. */
function parseCue(raw: unknown, where: string, problems: ContentProblems): AudioCue | null {
  if (raw === undefined) {
    return null;
  }
  if (!isObject(raw)) {
    problems.add(where, 'expected an object with "file"');
    return null;
  }
  checkKeys(raw, CUE_KEYS, where, problems);

  const file = optionalString(raw, 'file', where, problems);
  if (file === null) {
    problems.add(where, '"file" is required');
    return null;
  }
  return { file, volume: readVolume(raw, where, problems) };
}

function parseActions(raw: unknown, where: string, problems: ContentProblems): ActionDef[] {
  if (raw === undefined) {
    return [];
  }
  if (!Array.isArray(raw)) {
    problems.add(where, 'must be a list');
    return [];
  }

  const actions: ActionDef[] = [];
  raw.forEach((item, index) => {
    const action = parseAction(item, `${where}[${index}]`, problems);
    if (action) {
      actions.push(action);
    }
  });
  return actions;
}

function parseAction(raw: unknown, where: string, problems: ContentProblems): ActionDef | null {
  if (!isObject(raw)) {
    problems.add(where, 'expected an object');
    return null;
  }

  const kinds = ACTION_KINDS.filter((kind) => raw[kind] !== undefined);
  if (kinds.length !== 1) {
    problems.add(where, `needs exactly one of ${ACTION_KINDS.map((kind) => `"${kind}"`).join(', ')}`);
    return null;
  }

  const kind = kinds[0];
  if (kind === 'sound') {
    return parseSoundAction(raw, where, problems);
  }
  if (kind === 'dialogue') {
    return parseDialogueAction(raw, where, problems);
  }
  if (kind === 'go') {
    return parseGoAction(raw, where, problems);
  }
  if (kind === 'level') {
    return parseLevelAction(raw, where, problems);
  }
  if (kind === 'quit') {
    return parseQuitAction(raw, where, problems);
  }
  if (kind === 'dev') {
    return parseDevAction(raw, where, problems);
  }
  if (kind === 'fullscreen') {
    return parseFullscreenAction(raw, where, problems);
  }
  if (kind === 'shop') {
    return parseShopAction(raw, where, problems);
  }
  if (kind === 'focus') {
    return parseFocusAction(raw, where, problems);
  }
  if (kind === 'lock') {
    return parseLockAction(raw, where, problems);
  }
  if (kind === 'set') {
    return parseSetAction(raw, where, problems);
  }
  if (kind === 'chapter') {
    return parseChapterAction(raw, where, problems);
  }
  return parseShakeAction(raw, where, problems);
}

function parseSoundAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['sound', 'volume'], where, problems);
  const file = optionalString(raw, 'sound', where, problems);
  if (file === null) {
    return null;
  }
  return { type: 'sound', file, volume: readVolume(raw, where, problems) };
}

function parseDialogueAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['dialogue'], where, problems);
  const id = optionalString(raw, 'dialogue', where, problems);
  if (id === null) {
    return null;
  }
  return { type: 'dialogue', id };
}

function parseGoAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['go'], where, problems);
  const sceneId = optionalString(raw, 'go', where, problems);
  if (sceneId === null) {
    return null;
  }
  return { type: 'go', sceneId };
}

function parseLevelAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['level'], where, problems);
  const levelId = optionalString(raw, 'level', where, problems);
  if (levelId === null) {
    return null;
  }
  return { type: 'level', levelId };
}

function parseFullscreenAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['fullscreen'], where, problems);
  if (raw.fullscreen !== true) {
    problems.add(where, '"fullscreen" must be true');
    return null;
  }
  return { type: 'fullscreen' };
}

function parseDevAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['dev'], where, problems);
  if (raw.dev !== true) {
    problems.add(where, '"dev" must be true');
    return null;
  }
  return { type: 'dev' };
}

function parseShopAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['shop'], where, problems);
  if (raw.shop !== true) {
    problems.add(where, '"shop" must be true');
    return null;
  }
  return { type: 'shop' };
}

function parseFocusAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['focus'], where, problems);
  if (raw.focus !== true) {
    problems.add(where, '"focus" must be true');
    return null;
  }
  return { type: 'focus' };
}

function parseLockAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['lock'], where, problems);
  const lockId = optionalString(raw, 'lock', where, problems);
  if (lockId === null) {
    return null;
  }
  return { type: 'lock', lockId };
}

function parseSetAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['set'], where, problems);
  const set = raw.set;
  if (!isObject(set) || Object.keys(set).length === 0) {
    problems.add(where, '"set" must be an object of keys and values, such as { "door_open": true }');
    return null;
  }
  const values: Record<string, StateValue> = {};
  for (const [key, value] of Object.entries(set)) {
    if (!isStateKey(key)) {
      problems.add(where, `"set" key "${key}" must be letters, digits, and . _ - / only`);
      continue;
    }
    if (!isStateValue(value)) {
      problems.add(where, `"set.${key}" must be true, false, a number, or text`);
      continue;
    }
    values[key] = value;
  }
  return Object.keys(values).length > 0 ? { type: 'set', values } : null;
}

function parseChapterAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['chapter'], where, problems);
  const chapterId = optionalString(raw, 'chapter', where, problems);
  if (chapterId === null) {
    return null;
  }
  return { type: 'chapter', chapterId };
}

function parseTimer(raw: unknown, fallback: TimerKind, where: string, problems: ContentProblems): TimerKind {
  if (raw === undefined) {
    return fallback;
  }
  if (typeof raw === 'string' && TIMERS.includes(raw as TimerKind)) {
    return raw as TimerKind;
  }
  problems.add(where, `"timer" must be ${TIMERS.map((value) => `"${value}"`).join(' or ')}`);
  return fallback;
}

/**
 * { "item.wireless-mouse": true, "calls": { ">=": 2 } }
 * A plain value means equal. An object holds one comparison.
 */
export function parseRequires(raw: unknown, where: string, problems: ContentProblems): Requirement[] {
  if (raw === undefined) {
    return [];
  }
  if (!isObject(raw)) {
    problems.add(where, 'must be an object of keys and expected values, such as { "item.wireless-mouse": true }');
    return [];
  }
  const requirements: Requirement[] = [];
  for (const [key, expected] of Object.entries(raw)) {
    if (!isStateKey(key)) {
      problems.add(where, `key "${key}" must be letters, digits, and . _ - / only`);
      continue;
    }
    if (isStateValue(expected)) {
      requirements.push({ key, op: '==', value: expected });
      continue;
    }
    if (isObject(expected)) {
      const entries = Object.entries(expected);
      const [op, value] = entries[0] ?? [];
      if (entries.length === 1 && COMPARE_OPS.includes(op as CompareOp) && isStateValue(value)) {
        requirements.push({ key, op: op as CompareOp, value });
        continue;
      }
    }
    problems.add(
      where,
      `"${key}" must be a value, or one comparison such as { ">=": 2 } (${COMPARE_OPS.join(' ')})`,
    );
  }
  return requirements;
}

/**
 * Reads chapter.json. Level ids are folder names inside the chapter's levels folder.
 * A level left out of "levels" still loads, but Start Focus never opens it.
 */
export function parseChapter(
  id: string,
  file: string,
  raw: unknown,
  problems: ContentProblems,
): ChapterDef | null {
  if (!isObject(raw)) {
    problems.add(file, 'expected an object');
    return null;
  }
  checkKeys(raw, CHAPTER_KEYS, file, problems);

  const levels: ChapterLevelDef[] = [];
  if (!Array.isArray(raw.levels) || raw.levels.length === 0) {
    problems.add(file, '"levels" needs at least one level, such as [{ "id": "level-0" }]');
  } else {
    raw.levels.forEach((entry, index) => {
      const where = `${file} → levels[${index}]`;
      const level = typeof entry === 'string' ? { id: entry } : entry;
      if (!isObject(level)) {
        problems.add(where, 'expected an object with "id"');
        return;
      }
      checkKeys(level, CHAPTER_LEVEL_KEYS, where, problems);
      const localId = optionalString(level, 'id', where, problems);
      if (localId === null) {
        problems.add(where, '"id" is required. It is the level folder name, such as "level-1"');
        return;
      }
      levels.push({
        levelId: `${id}/${localId}`,
        gates: parseGates(level.gates, `${where}.gates`, problems),
      });
    });
  }

  return {
    id,
    number: chapterNumber(id),
    title: chapterTitle(id),
    name: optionalString(raw, 'name', file, problems) ?? '',
    intro: optionalString(raw, 'intro', file, problems),
    titleCard: raw.titleCard !== false,
    shopByStory: raw.shopByStory === true,
    file,
    levels,
  };
}

function parseGates(raw: unknown, where: string, problems: ContentProblems): ChapterGate[] {
  if (raw === undefined) {
    return [];
  }
  if (!Array.isArray(raw)) {
    problems.add(where, 'must be a list');
    return [];
  }
  const gates: ChapterGate[] = [];
  raw.forEach((item, index) => {
    const gateWhere = `${where}[${index}]`;
    if (!isObject(item)) {
      problems.add(gateWhere, 'expected an object with "requires"');
      return;
    }
    checkKeys(item, GATE_KEYS, gateWhere, problems);
    const requires = parseRequires(item.requires, `${gateWhere}.requires`, problems);
    if (requires.length === 0) {
      problems.add(gateWhere, '"requires" needs at least one test');
      return;
    }
    gates.push({ requires, message: optionalString(item, 'message', gateWhere, problems), glitch: item.glitch === true });
  });
  return gates;
}

function isStateKey(key: string): boolean {
  return /^[A-Za-z0-9_][A-Za-z0-9_.\-/]*$/.test(key);
}

function isStateValue(value: unknown): value is StateValue {
  return typeof value === 'boolean'
    || typeof value === 'string'
    || (typeof value === 'number' && Number.isFinite(value));
}

function parseQuitAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['quit'], where, problems);
  if (raw.quit !== true) {
    problems.add(where, '"quit" must be true');
    return null;
  }
  return { type: 'quit' };
}

function parseShakeAction(raw: Json, where: string, problems: ContentProblems): ActionDef | null {
  checkKeys(raw, ['shake'], where, problems);
  const shake = raw.shake;
  if (shake === true) {
    return { type: 'shake', intensity: DEFAULT_SHAKE_INTENSITY, durationMs: DEFAULT_SHAKE_MS };
  }
  if (!isObject(shake)) {
    problems.add(where, '"shake" must be true, or an object with "intensity" and "duration"');
    return null;
  }

  checkKeys(shake, SHAKE_KEYS, where, problems);
  return {
    type: 'shake',
    intensity: readNonNegative(shake, 'intensity', DEFAULT_SHAKE_INTENSITY, where, problems),
    durationMs: readNonNegative(shake, 'duration', DEFAULT_SHAKE_MS, where, problems),
  };
}

function parseLocks(raw: unknown, where: string, problems: ContentProblems): LevelLockDef[] {
  if (raw === undefined) {
    return [];
  }
  if (!isObject(raw)) {
    problems.add(where, 'must be an object, with locks keyed by id');
    return [];
  }
  const locks: LevelLockDef[] = [];
  for (const [id, rawLock] of Object.entries(raw)) {
    const lock = parseLock(id, rawLock, `${where}.${id}`, problems);
    if (lock) {
      locks.push(lock);
    }
  }
  return locks;
}

/** A broken values or combination drops the lock. Everything else falls back to a default. */
function parseLock(id: string, raw: unknown, where: string, problems: ContentProblems): LevelLockDef | null {
  if (!isObject(raw)) {
    problems.add(where, 'expected an object');
    return null;
  }
  checkKeys(raw, LOCK_KEYS, where, problems);

  const listed = readStringList(raw, 'values', where, problems);
  if (listed === null) {
    return null;
  }
  const values = [...new Set(listed)];
  if (values.length < listed.length) {
    problems.add(where, '"values" lists the same value twice. Each wheel would stop on it twice');
  }
  if (values.length < 2) {
    problems.add(where, '"values" needs at least two different values');
    return null;
  }

  const combination = readStringList(raw, 'combination', where, problems);
  if (combination === null) {
    return null;
  }
  if (combination.length === 0 || combination.length > LOCK_CONFIG.maxWheels) {
    problems.add(where, `"combination" needs from 1 to ${LOCK_CONFIG.maxWheels} values, one per wheel`);
    return null;
  }
  const missing = combination.filter((value) => !values.includes(value));
  if (missing.length > 0) {
    problems.add(where, `"combination" uses ${missing.map((value) => `"${value}"`).join(', ')}, which is not in "values"`);
    return null;
  }

  let start: string[] | null = null;
  if (raw.start !== undefined) {
    start = readStringList(raw, 'start', where, problems);
    if (start && (start.length !== combination.length || start.some((value) => !values.includes(value)))) {
      problems.add(where, '"start" needs one value from "values" per wheel, like "combination"');
      start = null;
    }
  }
  const opening = start ?? combination.map(() => values[0]);
  if (opening.every((value, wheel) => value === combination[wheel])) {
    problems.add(where, 'the wheels start on the combination. Set "start" to other values');
  }

  return {
    id,
    title: optionalString(raw, 'title', where, problems) ?? 'Lock',
    values,
    combination,
    start,
    panel: optionalString(raw, 'panel', where, problems),
    sounds: parseLockSounds(raw.sounds, `${where}.sounds`, problems),
    onSolved: parseActions(raw.onSolved, `${where}.onSolved`, problems),
  };
}

/** A sound left out uses LOCK_DEFAULT_SOUNDS. null keeps that moment silent. */
function parseLockSounds(raw: unknown, where: string, problems: ContentProblems): LockSounds {
  const sounds: LockSounds = { ...LOCK_DEFAULT_SOUNDS };
  if (raw === undefined) {
    return sounds;
  }
  if (!isObject(raw)) {
    problems.add(where, `expected an object with ${LOCK_SOUND_KEYS.map((key) => `"${key}"`).join(', ')}`);
    return sounds;
  }
  checkKeys(raw, LOCK_SOUND_KEYS, where, problems);
  for (const key of LOCK_SOUND_KEYS) {
    const value = raw[key];
    if (value === null) {
      sounds[key] = null;
    } else if (value !== undefined) {
      sounds[key] = parseCue(value, `${where}.${key}`, problems) ?? LOCK_DEFAULT_SOUNDS[key];
    }
  }
  return sounds;
}

function parseTriggers(raw: unknown, where: string, problems: ContentProblems): TriggerDef[] {
  if (raw === undefined) {
    return [];
  }
  if (!Array.isArray(raw)) {
    problems.add(where, 'must be a list');
    return [];
  }

  const triggers: TriggerDef[] = [];
  raw.forEach((item, index) => {
    const trigger = parseTrigger(item, `${where}[${index}]`, index, problems);
    if (trigger) {
      triggers.push(trigger);
    }
  });
  return triggers;
}

function parseTrigger(
  raw: unknown,
  where: string,
  index: number,
  problems: ContentProblems,
): TriggerDef | null {
  if (!isObject(raw)) {
    problems.add(where, 'expected an object');
    return null;
  }
  checkKeys(raw, TRIGGER_KEYS, where, problems);

  const x = requiredNumber(raw, 'x', where, problems);
  const y = requiredNumber(raw, 'y', where, problems);
  const width = readPositive(raw, 'width', where, problems);
  const height = readPositive(raw, 'height', where, problems);
  if (x === null || y === null || width === null || height === null) {
    return null;
  }

  const id = optionalString(raw, 'id', where, problems) ?? `trigger-${index}`;
  if (raw.id === undefined) {
    problems.add(where, '"id" is required');
  }
  if (raw.actions === undefined) {
    problems.add(where, '"actions" is required');
  }

  return {
    id,
    label: optionalString(raw, 'label', where, problems),
    once: readBool(raw, 'once', true, where, problems),
    requires: parseRequires(raw.requires, `${where}.requires`, problems),
    x,
    y,
    width,
    height,
    actions: parseActions(raw.actions, `${where}.actions`, problems),
  };
}

function parseTexts(raw: unknown, where: string, problems: ContentProblems): TextDef[] {
  if (raw === undefined) {
    return [];
  }
  if (!Array.isArray(raw)) {
    problems.add(where, 'must be a list');
    return [];
  }

  const texts: TextDef[] = [];
  raw.forEach((item, index) => {
    const text = parseText(item, `${where}[${index}]`, problems);
    if (text) {
      texts.push(text);
    }
  });
  return texts;
}

function parseText(raw: unknown, where: string, problems: ContentProblems): TextDef | null {
  if (!isObject(raw)) {
    problems.add(where, 'expected an object');
    return null;
  }
  checkKeys(raw, TEXT_KEYS, where, problems);

  const text = optionalString(raw, 'text', where, problems);
  const x = requiredNumber(raw, 'x', where, problems);
  const y = requiredNumber(raw, 'y', where, problems);
  if (text === null) {
    problems.add(where, '"text" is required');
  }
  if (text === null || x === null || y === null) {
    return null;
  }

  let size = DEFAULT_TEXT_SIZE;
  if (raw.size !== undefined) {
    size = readPositive(raw, 'size', where, problems) ?? DEFAULT_TEXT_SIZE;
  }

  return { text, x, y, size };
}

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Catches typos such as "backgroud", which would otherwise be ignored silently. */
function checkKeys(raw: Json, allowed: readonly string[], where: string, problems: ContentProblems): void {
  for (const key of Object.keys(raw)) {
    if (!allowed.includes(key)) {
      problems.add(where, `unknown field "${key}" (allowed: ${allowed.join(', ')})`);
    }
  }
}

function readBool(
  raw: Json,
  key: string,
  fallback: boolean,
  where: string,
  problems: ContentProblems,
): boolean {
  const value = raw[key];
  if (value === undefined) {
    return fallback;
  }
  if (typeof value !== 'boolean') {
    problems.add(where, `"${key}" must be true or false`);
    return fallback;
  }
  return value;
}

function optionalString(raw: Json, key: string, where: string, problems: ContentProblems): string | null {
  const value = raw[key];
  if (value === undefined) {
    return null;
  }
  if (typeof value !== 'string' || value.trim() === '') {
    problems.add(where, `"${key}" must be a non-empty string`);
    return null;
  }
  return value;
}

/** A list of non-empty strings. Numbers are read as text, so [1, 2] works like ["1", "2"]. */
function readStringList(raw: Json, key: string, where: string, problems: ContentProblems): string[] | null {
  const value = raw[key];
  if (value === undefined) {
    problems.add(where, `"${key}" is required`);
    return null;
  }
  if (!Array.isArray(value)) {
    problems.add(where, `"${key}" must be a list`);
    return null;
  }
  const items: string[] = [];
  for (const item of value) {
    const text = typeof item === 'number' && Number.isFinite(item) ? String(item) : item;
    if (typeof text !== 'string' || text.trim() === '') {
      problems.add(where, `"${key}" must only hold non-empty text or numbers`);
      return null;
    }
    items.push(text);
  }
  return items;
}

function requiredNumber(raw: Json, key: string, where: string, problems: ContentProblems): number | null {
  const value = raw[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    problems.add(where, `"${key}" must be a number`);
    return null;
  }
  return value;
}

/** Missing volume is 1. An invalid volume is reported and replaced with 1. */
function readVolume(raw: Json, where: string, problems: ContentProblems): number {
  if (raw.volume === undefined) {
    return 1;
  }
  if (typeof raw.volume !== 'number' || raw.volume < 0 || raw.volume > 1) {
    problems.add(where, '"volume" must be a number from 0 to 1');
    return 1;
  }
  return raw.volume;
}

function readPositive(raw: Json, key: string, where: string, problems: ContentProblems): number | null {
  const value = requiredNumber(raw, key, where, problems);
  if (value === null) {
    return null;
  }
  if (value <= 0) {
    problems.add(where, `"${key}" must be above 0`);
    return null;
  }
  return value;
}

function readNonNegative(
  raw: Json,
  key: string,
  fallback: number,
  where: string,
  problems: ContentProblems,
): number {
  if (raw[key] === undefined) {
    return fallback;
  }
  const value = requiredNumber(raw, key, where, problems);
  if (value === null) {
    return fallback;
  }
  if (value < 0) {
    problems.add(where, `"${key}" must be 0 or above`);
    return fallback;
  }
  return value;
}
