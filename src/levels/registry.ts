import { level0 } from './chapter-1/level0';
import { level1 } from './chapter-1/level1';
import { level3 } from './chapter-1/level3';
import { rebootMenu } from './chapter-reboot/menu';
import { session1 } from './chapter-reboot/session1';
import { session2 } from './chapter-reboot/session2';
import { session3 } from './chapter-reboot/session3';
import { session4 } from './chapter-reboot/session4';
import { session5 } from './chapter-reboot/session5';
import { session6 } from './chapter-reboot/session6';
import type { LevelScriptFactory } from './LevelScript';

/**
 * Level id to script, for levels that need code beyond level.json.
 * Most levels have none. A new one goes in src/levels/<chapter>/ and gets a line here.
 */
export const LEVEL_SCRIPTS: Readonly<Record<string, LevelScriptFactory>> = {
  'chapter-1/level-0': level0,
  'chapter-1/level-1': level1,
  'chapter-1/level-3': level3,
  'chapter-reboot/session-1': session1,
  'chapter-reboot/session-2': session2,
  'chapter-reboot/session-3': session3,
  'chapter-reboot/session-4': session4,
  'chapter-reboot/session-5': session5,
  'chapter-reboot/session-6': session6,
  // The menu reads the chapter itself, so it stays plain for the others.
  menu: rebootMenu,
};
