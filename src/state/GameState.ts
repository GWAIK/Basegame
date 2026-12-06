import type { StateValue } from '../content/types';

/**
 * Everything the player has done, in one place, as plain keys and values.
 * Chapters, the shop, locks, one-time triggers, and Ink facts all write here,
 * so a trigger or a chapter gate can test any of them with "requires".
 *
 * Keys the engine writes:
 *   chapter                      current chapter id, such as "chapter-1"
 *   day.<chapter>                finished focus days in that chapter
 *   seen.<chapter>               its title card was shown
 *   shop.unlocked                the menu shop is open
 *   coins                        the wallet
 *   item.<shop item id>          that item was bought
 *   lock.<level id>/<lock id>    that lock was solved
 *   trigger.<level>/<scene>/<id> that one-time trigger ran
 * Ink VARs keep their own name, such as "reply" or "calls".
 *
 * This launch only, like before. snapshot() and restore() are what a save will use later.
 */
export class GameState {
  private readonly values = new Map<string, StateValue>();
  private readonly listeners = new Set<(key: string, value: StateValue | undefined) => void>();

  constructor() {
    for (const legacy of ['focus-iris-progression', 'focus-iris-wallet']) {
      try {
        localStorage.removeItem(legacy);
      } catch {
        // Storage may be unavailable. This launch still starts from zero.
      }
    }
  }

  get(key: string): StateValue | undefined {
    return this.values.get(key);
  }

  has(key: string): boolean {
    return this.values.has(key);
  }

  /** A flag. Missing, false, 0, and "" all read as false. */
  flag(key: string): boolean {
    return Boolean(this.values.get(key));
  }

  /** A count. Missing or not a number reads as 0. */
  number(key: string): number {
    const value = this.values.get(key);
    return typeof value === 'number' ? value : 0;
  }

  text(key: string): string | null {
    const value = this.values.get(key);
    return typeof value === 'string' ? value : null;
  }

  /** Listeners only hear real changes, so writing the same value twice is free. */
  set(key: string, value: StateValue): void {
    if (this.values.get(key) === value) {
      return;
    }
    this.values.set(key, value);
    this.notify(key, value);
  }

  add(key: string, amount: number): number {
    const next = this.number(key) + amount;
    this.set(key, next);
    return next;
  }

  delete(key: string): void {
    if (!this.values.has(key)) {
      return;
    }
    this.values.delete(key);
    this.notify(key, undefined);
  }

  /** Every key under a prefix, such as "trigger.chapter-1/level-1/". */
  keys(prefix = ''): string[] {
    return [...this.values.keys()].filter((key) => key.startsWith(prefix));
  }

  deletePrefix(prefix: string): void {
    for (const key of this.keys(prefix)) {
      this.delete(key);
    }
  }

  /** Called with the key and its new value, or undefined once deleted. Returns an unsubscribe. */
  onChange(listener: (key: string, value: StateValue | undefined) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  snapshot(): Record<string, StateValue> {
    return Object.fromEntries([...this.values].sort(([a], [b]) => a.localeCompare(b)));
  }

  restore(values: Readonly<Record<string, StateValue>>): void {
    for (const key of this.keys()) {
      if (!(key in values)) {
        this.delete(key);
      }
    }
    for (const [key, value] of Object.entries(values)) {
      this.set(key, value);
    }
  }

  private notify(key: string, value: StateValue | undefined): void {
    for (const listener of this.listeners) {
      listener(key, value);
    }
  }
}
