import type { ActionDef, LevelDef, Requirement, SceneDef, TriggerDef } from '../content/types';
import type { Game } from '../core/Game';
import { meets, meetsAll } from '../state/conditions';
import {
  badge,
  button,
  el,
  fileName,
  formatNumber,
  heading,
  hint,
  numberField,
  section,
  selectField,
  snippet,
  textField,
  toggleField,
} from './dockUi';
import {
  notifySceneTransform,
  sceneEditor,
  sceneItemKey,
  sceneSnippet,
  selectSceneItem,
  type SceneKind,
  type SceneSelection,
} from './sceneEditor';

export const KINDS: readonly { kind: SceneKind; title: string; single: string }[] = [
  { kind: 'background', title: 'Background', single: 'Background' },
  { kind: 'character', title: 'Characters', single: 'Character' },
  { kind: 'text', title: 'Texts', single: 'Text' },
  { kind: 'trigger', title: 'Triggers', single: 'Trigger' },
];

export interface Row {
  selection: SceneSelection;
  key: string;
  label: string;
}

export function rowsFor(scene: SceneDef, kind: SceneKind): Row[] {
  if (kind === 'background') {
    return [{ selection: { kind, index: 0 }, key: sceneItemKey(kind, 0), label: fileName(scene.background) || 'None' }];
  }
  if (kind === 'character') {
    return scene.characters.map((character, index) => ({
      selection: { kind, index },
      key: sceneItemKey(kind, index),
      label: fileName(character.image) || 'Character',
    }));
  }
  if (kind === 'text') {
    return scene.texts.map((text, index) => ({
      selection: { kind, index },
      key: sceneItemKey(kind, index),
      label: text.text || 'Text',
    }));
  }
  return scene.triggers.map((trigger, index) => ({
    selection: { kind, index },
    key: sceneItemKey(kind, index, trigger.id),
    label: trigger.label || trigger.id,
  }));
}

/** What a trigger is doing right now: spent, waiting on its requires, or live. */
export function triggerStatus(game: Game, trigger: TriggerDef): { spent: boolean; gated: boolean } {
  const location = game.location;
  const spent = location !== null && game.state.has(`trigger.${location.levelId}/${location.sceneId}/${trigger.id}`);
  return { spent, gated: !meetsAll(game.state, trigger.requires) };
}

export function renderDetails(game: Game, level: LevelDef, scene: SceneDef): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const selection = sceneEditor.selected;
  const row = selection ? rowsFor(scene, selection.kind)[selection.index] : undefined;
  if (!selection || !row) {
    fragment.append(renderScene(game, level, scene));
    return fragment;
  }

  const kind = KINDS.find((entry) => entry.kind === selection.kind)?.single ?? '';
  const head = heading(row.label, kind);
  head.querySelector('.dock-heading-title')?.classList.add('js-selection-title');
  head.append(button('Deselect', () => selectSceneItem(null), 'dock-btn dock-btn-small dock-heading-action'));
  fragment.append(head);
  if (!sceneEditor.open && selection.kind !== 'background') {
    fragment.append(hint('Turn on Select to drag it in the scene.'));
  }

  if (selection.kind === 'background') {
    fragment.append(section('details.background', 'Background', (body) => {
      body.append(imageField(game, 'Image', scene.background ?? '', (path) => {
        scene.background = path || null;
        void reloadKeeping(game, selection);
      }));
    }));
  } else if (selection.kind === 'character') {
    const character = scene.characters[selection.index];
    if (!character) {
      return fragment;
    }
    fragment.append(section('details.character', 'Character', (body) => {
      body.append(imageField(game, 'Image', character.image, (path) => {
        character.image = path;
        void reloadKeeping(game, selection);
      }));
    }));
    fragment.append(section('details.transform', 'Transform', (body) => {
      body.append(
        bound(numberField('X', character.x, (value) => (character.x = value), { bind: 'x' })),
        bound(numberField('Y', character.y, (value) => (character.y = value), { bind: 'y' })),
        bound(numberField('Scale', character.scale, (value) => (character.scale = value), { step: 0.01, min: 0.01, bind: 'scale' })),
      );
    }));
  } else if (selection.kind === 'text') {
    const text = scene.texts[selection.index];
    if (!text) {
      return fragment;
    }
    fragment.append(section('details.text', 'Text', (body) => {
      body.append(
        bound(textField('Text', text.text, (value) => (text.text = value), 'text')),
        bound(numberField('Size', text.size, (value) => (text.size = value), { min: 1, bind: 'size' })),
      );
    }));
    fragment.append(section('details.transform', 'Transform', (body) => {
      body.append(
        bound(numberField('X', text.x, (value) => (text.x = value), { bind: 'x' })),
        bound(numberField('Y', text.y, (value) => (text.y = value), { bind: 'y' })),
      );
    }));
  } else {
    const trigger = scene.triggers[selection.index];
    if (!trigger) {
      return fragment;
    }
    fragment.append(renderTriggerStatus(game, trigger));
    fragment.append(section('details.trigger', 'Trigger', (body) => {
      body.append(
        bound(textField('Id', trigger.id, (value) => (trigger.id = value), 'id')),
        bound(textField('Label', trigger.label ?? '', (value) => (trigger.label = value.length > 0 ? value : null), 'label')),
        toggleField('One time', trigger.once, (value) => {
          game.setTriggerOnce(trigger, value);
          notifySceneTransform();
        }),
      );
    }));
    fragment.append(section('details.transform', 'Transform', (body) => {
      body.append(
        bound(numberField('X', trigger.x, (value) => (trigger.x = value), { bind: 'x' })),
        bound(numberField('Y', trigger.y, (value) => (trigger.y = value), { bind: 'y' })),
        bound(numberField('Width', trigger.width, (value) => (trigger.width = value), { min: 1, bind: 'width' })),
        bound(numberField('Height', trigger.height, (value) => (trigger.height = value), { min: 1, bind: 'height' })),
      );
    }));
    fragment.append(section('details.logic', 'Logic', (body) => {
      body.append(el('p', 'dock-sublabel', 'Requires'));
      body.append(renderRequires(game, trigger.requires, 'Always shown'));
      body.append(el('p', 'dock-sublabel', 'Actions'));
      body.append(renderActions(trigger.actions));
      body.append(hint('Edit these in level.json. The dock only reads them.'));
    }, false));
  }

  fragment.append(section('details.json', 'Level JSON', (body) => {
    const values = snippet(() => sceneSnippet(scene, sceneEditor.selected), 3);
    values.root.classList.add('js-scene-snippet');
    body.append(values.root);
  }));
  return fragment;
}

function renderTriggerStatus(game: Game, trigger: TriggerDef): HTMLElement {
  const status = triggerStatus(game, trigger);
  const row = el('div', 'dock-status js-trigger-status');
  if (status.spent) {
    row.append(badge('Spent', 'muted', 'This one-time trigger already ran'));
  } else if (status.gated) {
    row.append(badge('Hidden by requires', 'warn', 'Its requires fail on the current game state'));
  } else {
    row.append(badge('Live', 'good', 'Clickable now'));
  }
  if (trigger.once) {
    row.append(badge('One time', 'info'));
  }
  if (!trigger.label) {
    row.append(badge('Invisible', 'muted', 'No label, so nothing is drawn. Show boxes reveals it.'));
  }
  return row;
}

export function renderRequires(game: Game, requires: readonly Requirement[], empty: string): HTMLElement {
  if (requires.length === 0) {
    return el('p', 'dock-empty-line', empty);
  }
  const list = el('ul', 'dock-checks');
  for (const requirement of requires) {
    const pass = meets(game.state, requirement);
    const current = game.state.get(requirement.key);
    const item = el(
      'li',
      pass ? 'is-pass' : 'is-fail',
      el('span', 'dock-check-mark', pass ? '✓' : '✗'),
      el('code', '', `${requirement.key} ${requirement.op} ${JSON.stringify(requirement.value)}`),
    );
    item.title = `Now: ${current === undefined ? 'not set' : JSON.stringify(current)}`;
    list.append(item);
  }
  return list;
}

function renderActions(list: readonly ActionDef[]): HTMLElement {
  if (list.length === 0) {
    return el('p', 'dock-empty-line', 'No actions');
  }
  const ol = el('ol', 'dock-steps');
  for (const action of list) {
    ol.append(el('li', '', el('code', '', describeAction(action))));
  }
  return ol;
}

export function describeAction(action: ActionDef): string {
  switch (action.type) {
    case 'sound':
      return `sound ${fileName(action.file)}`;
    case 'dialogue':
      return `dialogue ${action.id}`;
    case 'go':
      return `go ${action.sceneId}`;
    case 'level':
      return `level ${action.levelId}`;
    case 'shake':
      return `shake ${action.intensity}`;
    case 'lock':
      return `lock ${action.lockId}`;
    case 'set':
      return `set ${Object.entries(action.values).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join(', ')}`;
    case 'chapter':
      return `chapter ${action.chapterId}`;
    default:
      return action.type;
  }
}

function renderScene(game: Game, level: LevelDef, scene: SceneDef): DocumentFragment {
  const fragment = document.createDocumentFragment();
  fragment.append(heading(scene.name, `Scene · ${level.label}`));
  fragment.append(hint('Pick something in the outliner, or turn on Select and click it in the scene.'));

  fragment.append(section('details.scene', 'Scene', (body) => {
    body.append(infoGrid([
      ['Level', level.id],
      ['Scene', scene.id],
      ['Start scene', level.startScene === scene.id ? 'yes' : level.startScene],
      ['Timer', level.timer],
      ['Background', fileName(scene.background) || 'none'],
      ['Characters', String(scene.characters.length)],
      ['Texts', String(scene.texts.length)],
      ['Triggers', String(scene.triggers.length)],
      ['Locks', level.locks.length > 0 ? level.locks.map((lock) => lock.id).join(', ') : 'none'],
    ]));
    body.append(el('div', 'dock-actions', button('Reload scene', () => void reloadKeeping(game, null), 'dock-btn', 'Load level.json values again from memory')));
  }));

  if (scene.triggers.length > 0) {
    fragment.append(section('details.triggers', 'Triggers now', (body) => {
      const list = el('div', 'dock-trigger-list js-trigger-list');
      fillTriggerList(game, scene, list);
      body.append(list);
    }));
  }
  return fragment;
}

function fillTriggerList(game: Game, scene: SceneDef, list: HTMLElement): void {
  list.replaceChildren();
  scene.triggers.forEach((trigger, index) => {
    const status = triggerStatus(game, trigger);
    const tone = status.spent ? 'muted' : status.gated ? 'warn' : 'good';
    const text = status.spent ? 'spent' : status.gated ? 'hidden' : 'live';
    const row = button('', () => selectSceneItem({ kind: 'trigger', index }), 'dock-trigger-row');
    row.append(el('span', 'dock-trigger-name', trigger.label || trigger.id), badge(text, tone));
    list.append(row);
  });
}

/** A state change can spend or reveal a trigger. Updates the badges without a full redraw. */
export function refreshTriggerStatus(game: Game, root: ParentNode, scene: SceneDef | null): void {
  if (!scene) {
    return;
  }
  const list = root.querySelector('.js-trigger-list');
  if (list instanceof HTMLElement) {
    fillTriggerList(game, scene, list);
  }
  const status = root.querySelector('.js-trigger-status');
  const selection = sceneEditor.selected;
  if (status && selection?.kind === 'trigger') {
    const trigger = scene.triggers[selection.index];
    if (trigger) {
      status.replaceWith(renderTriggerStatus(game, trigger));
    }
  }
}

function infoGrid(rows: readonly [string, string][]): HTMLElement {
  const grid = el('dl', 'dock-info');
  for (const [label, value] of rows) {
    const dd = el('dd', '', value);
    dd.title = value;
    grid.append(el('dt', '', label), dd);
  }
  return grid;
}

function imageField(game: Game, label: string, current: string, onChange: (path: string) => void): HTMLLabelElement {
  const paths = new Set(game.content.images());
  if (current) {
    paths.add(current);
  }
  const choices: { value: string; label: string; group?: string }[] = [{ value: '', label: 'None' }];
  for (const path of [...paths].sort((a, b) => a.localeCompare(b))) {
    const parts = path.split('/').filter(Boolean);
    choices.push({ value: path, label: fileName(path) || path, group: parts.slice(0, -1).join('/') || 'images' });
  }
  return selectField(label, choices, current, onChange);
}

/** Every edit in the details redraws the scene handles and the JSON snippet. */
function bound<T extends HTMLElement>(node: T): T {
  node.addEventListener('input', () => notifySceneTransform());
  return node;
}

/** Keeps the inputs in step while the selection is dragged in the scene. */
export function refreshBound(root: ParentNode, scene: SceneDef | null): void {
  const selection = sceneEditor.selected;
  if (!scene || !selection) {
    return;
  }
  const row = rowsFor(scene, selection.kind)[selection.index];
  if (row) {
    const title = root.querySelector('.js-selection-title');
    if (title) {
      title.textContent = row.label;
    }
    const name = document.querySelector('.dock-row.is-selected .dock-row-name');
    if (name instanceof HTMLElement) {
      name.textContent = row.label;
      name.title = row.label;
    }
  }
  const values = root.querySelector('.js-scene-snippet textarea');
  if (values instanceof HTMLTextAreaElement && document.activeElement !== values) {
    values.value = sceneSnippet(scene, selection);
  }
  for (const input of root.querySelectorAll<HTMLInputElement>('[data-bind]')) {
    if (input === document.activeElement) {
      continue;
    }
    const next = boundValue(scene, selection, input.dataset.bind ?? '');
    if (next === null) {
      continue;
    }
    input.value = typeof next === 'number' ? formatNumber(next, Number(input.step) || 1) : next;
  }
}

function boundValue(scene: SceneDef, selection: SceneSelection, bind: string): string | number | null {
  const item =
    selection.kind === 'character'
      ? scene.characters[selection.index]
      : selection.kind === 'text'
        ? scene.texts[selection.index]
        : selection.kind === 'trigger'
          ? scene.triggers[selection.index]
          : undefined;
  if (!item) {
    return null;
  }
  if (bind === 'label' && 'label' in item) {
    return item.label ?? '';
  }
  const value = (item as unknown as Record<string, unknown>)[bind];
  return typeof value === 'number' || typeof value === 'string' ? value : null;
}

/** Reloads the scene from the edited definitions, then selects the same thing again. */
export async function reloadKeeping(game: Game, selection: SceneSelection | null): Promise<void> {
  const location = game.location;
  if (!location) {
    return;
  }
  await game.goTo(location.levelId, location.sceneId);
  if (selection) {
    selectSceneItem(selection);
  }
}
