import type { Story } from 'inkjs/compiler/Compiler';
import type { StateValue } from '../content/types';
import type { GameState } from './GameState';

/**
 * Keeps Ink facts and the game state in step.
 *
 * An Ink VAR is a state key of the same name, both ways: `~ reply = "surprised"`
 * is readable from level.json with { "requires": { "reply": "surprised" } },
 * and { "set": { "calls": 2 } } is readable from Ink.
 *
 * Engine keys with dots or dashes reach Ink one way, when a VAR with the same
 * name in underscores exists: declare `VAR item_wireless_mouse = false` and Ink
 * can test whether the mouse was bought. Writing that VAR from Ink changes nothing in the game.
 */
export function bindInkState(story: Story, state: GameState): void {
  const variables = story.variablesState;

  for (const name of inkGlobalNames(story)) {
    const value = readInk(story, name);
    if (value !== null && !state.has(name)) {
      state.set(name, value);
    }
  }

  variables.ObserveVariableChange((name) => {
    const value = readInk(story, name);
    if (value !== null) {
      state.set(name, value);
    }
  });

  state.onChange((key, value) => {
    const name = inkName(key);
    if (value === undefined || !variables.GlobalVariableExistsWithName(name)) {
      return;
    }
    if (readInk(story, name) === value) {
      return;
    }
    try {
      variables.$(name, value);
    } catch (error) {
      console.warn(`[ink] Could not set ${name}`, error);
    }
  });

  // Engine keys set before the story existed, such as coins, reach their Ink VAR now.
  for (const key of state.keys()) {
    const value = state.get(key);
    const name = inkName(key);
    if (value !== undefined && key !== name && variables.GlobalVariableExistsWithName(name)) {
      variables.$(name, value);
    }
  }
}

/** "item.wireless-mouse" → "item_wireless_mouse". */
export function inkName(key: string): string {
  return key.replace(/[^A-Za-z0-9_]/g, '_');
}

function readInk(story: Story, name: string): StateValue | null {
  const value = story.variablesState.$(name);
  if (typeof value === 'boolean' || typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return null;
}

/** inkjs keeps the global names private. Reading them is the only way to list every VAR. */
function inkGlobalNames(story: Story): string[] {
  const globals = (story.variablesState as unknown as { _globalVariables?: Map<string, unknown> })._globalVariables;
  return globals instanceof Map ? [...globals.keys()] : [];
}
