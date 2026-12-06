import type { Requirement, StateValue } from '../content/types';
import type { GameState } from './GameState';

/** True when every test passes. An empty list always passes. */
export function meetsAll(state: GameState, requires: readonly Requirement[]): boolean {
  return requires.every((requirement) => meets(state, requirement));
}

/**
 * A key that was never set reads as the empty value of the expected type:
 * false, 0, or "". So { "item.night-study": false } passes before the purchase.
 */
export function meets(state: GameState, requirement: Requirement): boolean {
  const actual = read(state.get(requirement.key), requirement.value);
  const expected = requirement.value;
  switch (requirement.op) {
    case '==':
      return actual === expected;
    case '!=':
      return actual !== expected;
    case '>':
      return actual > expected;
    case '>=':
      return actual >= expected;
    case '<':
      return actual < expected;
    case '<=':
      return actual <= expected;
  }
}

function read(value: StateValue | undefined, expected: StateValue): StateValue {
  if (typeof expected === 'boolean') {
    return Boolean(value);
  }
  if (typeof expected === 'number') {
    return typeof value === 'number' ? value : Number(value ?? 0) || 0;
  }
  return value === undefined ? '' : String(value);
}
