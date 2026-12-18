import { START_CHAPTER } from '../progression/Progression';
import type { StateValue } from '../content/types';
import type { Game } from '../core/Game';
import { SHOP_ITEMS } from '../shop/catalog';
import { meetsAll } from '../state/conditions';
import {
  actions,
  badge,
  button,
  copyText,
  el,
  hint,
  iconButton,
  numberField,
  section,
  selectField,
  toggleField,
} from './dockUi';
import { renderRequires } from './dockDetails';

/**
 * The game state, readable and writable by hand: chapter progress, the wallet,
 * shop items, and every key with its value. Writes go through GameState, so Ink,
 * triggers, gates, and the shop hear them like any other change.
 */
export function renderState(game: Game, filter: { value: string }): DocumentFragment {
  const fragment = document.createDocumentFragment();
  fragment.append(renderProgress(game));
  fragment.append(renderWallet(game));
  fragment.append(renderKeys(game, filter));
  return fragment;
}

function renderProgress(game: Game): HTMLElement {
  return section('state.progress', 'Chapter progress', (body) => {
    const chapters = game.content.chapters;
    if (chapters.length === 0) {
      body.append(hint('No chapter in content/chapters.'));
      return;
    }
    const currentId = game.state.text('chapter');
    const chapter = (currentId ? game.content.chapter(currentId) : null)
      ?? game.content.chapter(START_CHAPTER) ?? game.content.firstChapter ?? chapters[0];
    const day = game.state.number(`day.${chapter.id}`);

    body.append(selectField(
      'Chapter',
      chapters.map((entry) => ({ value: entry.id, label: `${entry.title} · ${entry.name}` })),
      chapter.id,
      (id) => game.state.set('chapter', id),
    ));
    body.append(numberField('Days done', day, (value) => game.state.set(`day.${chapter.id}`, Math.round(value)), {
      min: 0,
      max: 99,
    }));
    if (chapter.intro) {
      body.append(toggleField('Intro seen', game.state.flag(`intro.${chapter.id}`), (value) =>
        writeFlag(game, `intro.${chapter.id}`, value),
      ));
    }
    body.append(toggleField('Title card seen', game.state.flag(`seen.${chapter.id}`), (value) =>
      writeFlag(game, `seen.${chapter.id}`, value),
    ));
    body.append(toggleField('Shop unlocked', game.state.flag('shop.unlocked'), (value) =>
      writeFlag(game, 'shop.unlocked', value),
    ));

    // The same pick Start Focus makes, so you can see what it will open before pressing it.
    const steps = el('ol', 'dock-plan');
    const index = Math.min(day, chapter.levels.length - 1);
    chapter.levels.forEach((entry, position) => {
      const level = game.content.level(entry.levelId);
      const failing = entry.gates.filter((gate) => !meetsAll(game.state, gate.requires));
      const item = el('li', position === index ? 'is-next' : position < index ? 'is-done' : '');
      const name = el('button', 'dock-plan-name', level?.label ?? entry.levelId);
      name.type = 'button';
      name.title = `Open ${entry.levelId} now`;
      name.addEventListener('click', () => void game.devJump(entry.levelId));
      item.append(name);
      if (position === index) {
        item.append(failing.length > 0 ? badge('blocked', 'warn', failing[0].message ?? '') : badge('next', 'good'));
      } else if (position < index) {
        item.append(badge('done', 'muted'));
      }
      if (entry.gates.length > 0) {
        const gates = el('div', 'dock-plan-gates');
        for (const gate of entry.gates) {
          gates.append(renderRequires(game, gate.requires, ''));
        }
        item.append(gates);
      }
      steps.append(item);
    });
    body.append(el('p', 'dock-sublabel', 'Start Focus order'), steps);
    body.append(hint('Click a level to open it now. Start Focus picks the green one.'));
  });
}

function renderWallet(game: Game): HTMLElement {
  return section('state.wallet', 'Wallet and items', (body) => {
    body.append(numberField('Coins', game.state.number('coins'), (value) => game.state.set('coins', Math.round(value)), {
      min: 0,
    }));
    body.append(actions(
      button('+10', () => game.state.add('coins', 10)),
      button('+100', () => game.state.add('coins', 100)),
      button('Zero', () => game.state.set('coins', 0)),
    ));
    for (const item of SHOP_ITEMS) {
      if (item.price === 0) {
        continue;
      }
      const key = `item.${item.id}`;
      const row = toggleField(item.name, game.state.flag(key), (value) => writeFlag(game, key, value));
      row.title = `${key} · ${item.price} coins`;
      body.append(row);
    }
  });
}

function renderKeys(game: Game, filter: { value: string }): HTMLElement {
  return section('state.keys', 'All keys', (body) => {
    const search = el('input', 'dock-input dock-search');
    search.type = 'search';
    search.placeholder = 'Filter keys';
    search.value = filter.value;
    search.autocomplete = 'off';
    const list = el('div', 'dock-keys');
    const fill = () => {
      filter.value = search.value;
      list.replaceChildren(...keyRows(game, search.value));
    };
    search.addEventListener('input', fill);
    fill();

    const addKey = el('input', 'dock-input');
    addKey.placeholder = 'new.key';
    addKey.spellcheck = false;
    const addValue = el('input', 'dock-input');
    addValue.placeholder = 'true, 3, or text';
    addValue.spellcheck = false;
    const add = () => {
      const key = addKey.value.trim();
      if (!key) {
        addKey.focus();
        return;
      }
      game.state.set(key, parseValue(addValue.value));
      addKey.value = '';
      addValue.value = '';
    };
    addValue.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        add();
      }
    });

    body.append(
      search,
      list,
      el('div', 'dock-add-key', addKey, addValue, button('Set', add, 'dock-btn is-primary')),
      actions(
        button('Copy JSON', () => void copyText(JSON.stringify(game.state.snapshot(), null, 2))),
        button('Log', () => console.table(game.state.snapshot())),
      ),
      hint('Ink VARs keep their own name and cannot be removed here, only changed.'),
    );
  });
}

function keyRows(game: Game, query: string): HTMLElement[] {
  const needle = query.trim().toLowerCase();
  const snapshot = game.state.snapshot();
  const keys = Object.keys(snapshot).filter((key) => !needle || key.toLowerCase().includes(needle));
  if (keys.length === 0) {
    return [el('p', 'dock-empty-line', needle ? 'No key matches.' : 'Nothing set yet.')];
  }
  return keys.map((key) => keyRow(game, key, snapshot[key]));
}

function keyRow(game: Game, key: string, value: StateValue): HTMLElement {
  const name = el('span', 'dock-key-name', key);
  name.title = key;
  let control: HTMLElement;
  if (typeof value === 'boolean') {
    const input = el('input', 'dock-toggle');
    input.type = 'checkbox';
    input.checked = value;
    input.addEventListener('change', () => game.state.set(key, input.checked));
    control = el('span', 'dock-toggle-wrap', input);
  } else {
    const input = el('input', 'dock-input dock-key-value');
    input.type = typeof value === 'number' ? 'number' : 'text';
    input.value = String(value);
    input.spellcheck = false;
    input.addEventListener('change', () => {
      if (typeof value === 'number') {
        const next = Number(input.value);
        if (Number.isFinite(next)) {
          game.state.set(key, next);
        }
      } else {
        game.state.set(key, input.value);
      }
    });
    control = input;
  }
  const row = el('div', 'dock-key', name, control);
  if (isInkVar(game, key)) {
    row.append(badge('ink', 'info', 'An Ink VAR'));
  } else {
    row.append(iconButton('close', `Remove ${key}`, () => game.state.delete(key), 'dock-icon-btn dock-key-remove'));
  }
  return row;
}

/** Ink VARs stay in the story when the key goes, so false is written instead of a removal. */
function writeFlag(game: Game, key: string, value: boolean): void {
  if (value || isInkVar(game, key)) {
    game.state.set(key, value);
  } else {
    game.state.delete(key);
  }
}

function isInkVar(game: Game, key: string): boolean {
  return game.content.story?.variablesState.GlobalVariableExistsWithName(key) ?? false;
}

function parseValue(raw: string): StateValue {
  const text = raw.trim();
  if (text === 'true') {
    return true;
  }
  if (text === 'false') {
    return false;
  }
  if (text !== '' && Number.isFinite(Number(text))) {
    return Number(text);
  }
  return raw;
}
