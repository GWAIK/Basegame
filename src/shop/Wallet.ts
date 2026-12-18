import type { GameState } from '../state/GameState';
import { STARTER_OWNED, shopItem, type ShopItem } from './catalog';

/**
 * Coins and bought items, kept in the game state as "coins" and "item.<id>".
 * A chapter gate or a trigger can test a purchase with { "item.night-study": true }.
 */
export class Wallet {
  onChange: (() => void) | null = null;

  constructor(private readonly state: GameState) {
    state.onChange((key) => {
      if (key === 'coins' || key.startsWith('item.') || key.startsWith('day.')) {
        this.onChange?.();
      }
    });
  }

  get coins(): number {
    return this.state.number('coins');
  }

  owns(id: string): boolean {
    return (STARTER_OWNED as readonly string[]).includes(id) || this.state.flag(`item.${id}`);
  }

  /** False while the story has not reached it yet (afterDays, afterItem). An owned item always shows. */
  isOnSale(item: ShopItem): boolean {
    if (this.owns(item.id)) {
      return true;
    }
    if (item.afterDays !== undefined && item.chapter && this.state.number(`day.${item.chapter}`) < item.afterDays) {
      return false;
    }
    if (item.afterFlag !== undefined && !this.state.flag(item.afterFlag)) {
      return false;
    }
    return item.afterItem === undefined || this.owns(item.afterItem);
  }

  canAfford(id: string): boolean {
    const item = shopItem(id);
    return item !== null && !this.owns(id) && this.coins >= item.price;
  }

  /** Adds coins from a reward. */
  earn(amount: number): void {
    const gained = Math.floor(amount);
    if (gained <= 0) {
      return;
    }
    this.state.add('coins', gained);
  }

  /** Pays the price and keeps the item. False when it is already owned or too expensive. */
  buy(id: string): boolean {
    const item = shopItem(id);
    if (!item || this.owns(id) || !this.isOnSale(item) || this.coins < item.price) {
      return false;
    }
    this.state.add('coins', -item.price);
    this.state.set(`item.${id}`, true);
    return true;
  }
}
