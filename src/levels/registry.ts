import { level1 } from './chapter-1/level1';
import { level3 } from './chapter-1/level3';
import type { LevelScriptFactory } from './LevelScript';

/**
 * Level id to script, for levels that need code beyond level.json.
 * Most levels have none. A new one goes in src/levels/<chapter>/ and gets a line here.
 */
export const LEVEL_SCRIPTS: Readonly<Record<string, LevelScriptFactory>> = {
  'chapter-1/level-1': level1,
  'chapter-1/level-3': level3,
};
