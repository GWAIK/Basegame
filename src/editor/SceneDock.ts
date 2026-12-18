import type { SceneDef } from '../content/types';
import type { Game } from '../core/Game';
import { toggleContentProblems } from '../debug/ContentProblemsOverlay';
import { devTools } from '../debug/devTools';
import { triggerDebug } from '../debug/triggerDebug';
import { createDialogueBuilderWindow } from './DialogueBuilderWindow';
import {
  KINDS,
  refreshBound,
  refreshTriggerStatus,
  renderDetails,
  rowsFor,
  triggerStatus,
  type Row,
} from './dockDetails';
import { renderPlay } from './dockPlay';
import { renderState } from './dockState';
import {
  badge,
  blurFocus,
  el,
  fileName,
  fillSelect,
  icon,
  iconButton,
  isTyping,
  prefs,
  savePrefs,
  type DockTab,
} from './dockUi';
import {
  onSceneStructure,
  onSceneTransform,
  placeCharacter,
  placeText,
  placeTrigger,
  resetSceneEditor,
  sceneEditor,
  selectSceneItem,
  setSceneEditorOpen,
  toggleSceneItemHidden,
  type SceneSelection,
} from './sceneEditor';

const TABS: readonly { id: DockTab; label: string; title: string }[] = [
  { id: 'details', label: 'Details', title: 'The selection, or the scene when nothing is selected' },
  { id: 'play', label: 'Play', title: 'Timer, sound, dialogues, camera, and look tuning' },
  { id: 'state', label: 'State', title: 'Chapter progress, coins, items, and every game state key' },
];

const MIN_WIDTH = 280;
const MAX_WIDTH = 620;

/**
 * The dev editor docked on the right. Shift+F6 opens it, H folds it away.
 * Top: level and scene pickers, then the outliner of the open scene.
 * Bottom: Details (selection or scene), Play (run the game by hand), State (GameState).
 * Select mode lets viewport clicks pick and drag things in the scene.
 */
export function createSceneDock(game: Game): { show: () => void; hide: () => void } {
  const builder = createDialogueBuilderWindow(() => redrawHeader());

  // Header
  const selectMode = el('button', 'dock-tool', icon('cursor'), el('span', '', 'Select'));
  selectMode.type = 'button';
  selectMode.title = 'Pick and drag things in the scene';
  const addButton = el('button', 'dock-tool', icon('plus'), el('span', '', 'Add'));
  addButton.type = 'button';
  addButton.title = 'Place a trigger, a text, or an image';
  addButton.setAttribute('aria-expanded', 'false');
  const builderButton = el('button', 'dock-tool', icon('chat'), el('span', '', 'Builder'));
  builderButton.type = 'button';
  builderButton.title = 'Open the dialogue builder over the game';
  const hideButton = iconButton('chevron-right', 'Fold away (H)', () => collapse(), 'dock-icon-btn');
  const header = el(
    'header',
    'dock-header',
    el('span', 'dock-title', 'Editor'),
    el('div', 'dock-tools', selectMode, addButton, builderButton, hideButton),
  );

  // Level and scene
  const levelSelect = el('select', 'dock-input');
  levelSelect.title = 'Level';
  const sceneSelect = el('select', 'dock-input');
  sceneSelect.title = 'Scene';
  const nav = el('div', 'dock-nav', levelSelect, sceneSelect);

  // Outliner
  const search = el('input', 'dock-input dock-search');
  search.type = 'search';
  search.placeholder = 'Search the scene';
  search.autocomplete = 'off';
  const list = el('div', 'dock-list');
  const boxes = el('input', 'dock-toggle');
  boxes.type = 'checkbox';
  const boxesLabel = el('label', 'dock-foot-toggle', el('span', 'dock-toggle-wrap', boxes), el('span', '', 'Show boxes'));
  boxesLabel.title = 'Draw every trigger, even invisible ones';
  const problems = el('button', 'dock-problems', icon('warn'), el('span', '', String(game.content.problems.length)));
  problems.type = 'button';
  problems.title = `${game.content.problems.length} content problem(s). Click to list them.`;
  problems.hidden = game.content.problems.length === 0;
  const foot = el('footer', 'dock-foot', boxesLabel, problems);
  const outliner = el('section', 'dock-outliner', search, list, foot);

  const split = el('div', 'dock-split');
  split.setAttribute('role', 'separator');
  split.title = 'Drag to resize';

  // Bottom panel
  const tabBar = el('nav', 'dock-tabs');
  const tabButtons = new Map<DockTab, HTMLButtonElement>();
  for (const tab of TABS) {
    const node = el('button', 'dock-tab', tab.label);
    node.type = 'button';
    node.title = tab.title;
    node.addEventListener('click', () => {
      prefs.tab = tab.id;
      savePrefs();
      body.scrollTop = 0;
      redrawBody();
      blurFocus();
    });
    tabButtons.set(tab.id, node);
    tabBar.append(node);
  }
  const body = el('div', 'dock-body');
  const panel = el('section', 'dock-panel', tabBar, body);

  const menu = el('div', 'dock-menu');
  menu.hidden = true;

  const resize = el('div', 'dock-resize');
  const shell = el('aside', 'dock', resize, header, nav, outliner, split, panel, menu);
  shell.style.width = `${clampWidth(prefs.width)}px`;
  if (prefs.outlinerHeight !== null) {
    outliner.style.flex = '0 0 auto';
    outliner.style.height = `${prefs.outlinerHeight}px`;
  }

  const reopen = el('button', 'dock-reopen', icon('chevron-left'));
  reopen.type = 'button';
  reopen.title = 'Show editor (H)';
  reopen.setAttribute('aria-label', 'Show editor');
  reopen.hidden = true;

  document.body.append(shell, reopen);

  let shown = true;
  let available = true;
  let syncing = false;
  const stateFilter = { value: '' };

  // Rebuilding the panel under a focused input or a drag would drop it, so wait.
  let pointerInBody = false;
  let bodyStale = false;
  const bodyBusy = () =>
    pointerInBody || (document.activeElement instanceof HTMLElement && body.contains(document.activeElement) && isTyping(document.activeElement));

  function redraw(): void {
    const open = available && shown;
    shell.hidden = !available;
    shell.classList.toggle('is-collapsed', available && !shown);
    reopen.hidden = open || !available;
    applyInset(open ? shell : null);
    if (!open) {
      return;
    }
    syncNav();
    redrawHeader();
    redrawOutliner();
    redrawBody();
  }

  function redrawHeader(): void {
    selectMode.classList.toggle('is-on', sceneEditor.open);
    selectMode.setAttribute('aria-pressed', String(sceneEditor.open));
    builderButton.classList.toggle('is-on', builder.isOpen());
    boxes.checked = triggerDebug.visible;
  }

  function redrawOutliner(): void {
    const scene = currentScene(game);
    list.replaceChildren();
    if (!scene) {
      return;
    }
    list.append(renderList(game, scene, search.value));
    const selectedRow = list.querySelector('.dock-row.is-selected');
    if (selectedRow instanceof HTMLElement) {
      selectedRow.scrollIntoView({ block: 'nearest' });
    }
  }

  function redrawBody(): void {
    if (bodyBusy()) {
      bodyStale = true;
      return;
    }
    bodyStale = false;
    for (const [id, node] of tabButtons) {
      node.classList.toggle('is-active', id === prefs.tab);
    }
    const scroll = body.scrollTop;
    body.replaceChildren();
    const location = game.location;
    const level = location ? game.content.level(location.levelId) : null;
    const scene = currentScene(game);
    if (prefs.tab === 'play') {
      body.append(renderPlay(game));
    } else if (prefs.tab === 'state') {
      body.append(renderState(game, stateFilter));
    } else if (level && scene) {
      body.append(renderDetails(game, level, scene));
    }
    body.scrollTop = scroll;
  }

  const flushBody = () => {
    if (bodyStale && !bodyBusy()) {
      redrawBody();
    }
  };
  body.addEventListener('pointerdown', () => {
    pointerInBody = true;
  });
  window.addEventListener('pointerup', () => {
    if (!pointerInBody) {
      return;
    }
    pointerInBody = false;
    window.setTimeout(flushBody, 0);
  });
  body.addEventListener('focusout', () => window.setTimeout(flushBody, 0));

  // State changes come in bursts (a purchase writes coins and an item). One refresh per frame.
  let stateFrame = 0;
  game.events.on('state:change', () => {
    if (stateFrame || !available || !shown) {
      return;
    }
    stateFrame = requestAnimationFrame(() => {
      stateFrame = 0;
      redrawOutliner();
      if (prefs.tab === 'state') {
        redrawBody();
      } else if (prefs.tab === 'details') {
        refreshTriggerStatus(game, body, currentScene(game));
      }
    });
  });

  const closeMenu = () => {
    menu.hidden = true;
    addButton.classList.remove('is-on');
    addButton.setAttribute('aria-expanded', 'false');
  };
  const openMenu = () => {
    fillMenu(game, menu, closeMenu);
    const rect = addButton.getBoundingClientRect();
    menu.style.top = `${rect.bottom + 6}px`;
    menu.style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
    menu.hidden = false;
    addButton.classList.add('is-on');
    addButton.setAttribute('aria-expanded', 'true');
  };

  selectMode.addEventListener('click', () => {
    setSceneEditorOpen(!sceneEditor.open);
    blurFocus();
  });
  addButton.addEventListener('click', () => {
    if (menu.hidden) {
      openMenu();
    } else {
      closeMenu();
    }
    blurFocus();
  });
  builderButton.addEventListener('click', () => {
    builder.toggle();
    redrawHeader();
    blurFocus();
  });
  reopen.addEventListener('click', () => {
    expand();
    blurFocus();
  });
  boxes.addEventListener('change', () => {
    triggerDebug.visible = boxes.checked;
    blurFocus();
  });
  problems.addEventListener('click', () => {
    toggleContentProblems(game.content.problems);
    blurFocus();
  });
  search.addEventListener('input', redrawOutliner);
  levelSelect.addEventListener('change', () => {
    if (!syncing) {
      void game.devJump(levelSelect.value);
    }
    blurFocus();
  });
  sceneSelect.addEventListener('change', () => {
    const location = game.location;
    if (!syncing && location) {
      void game.goTo(location.levelId, sceneSelect.value);
    }
    blurFocus();
  });

  document.addEventListener('pointerdown', (event) => {
    if (menu.hidden) {
      return;
    }
    const target = event.target;
    if (target instanceof Node && (menu.contains(target) || addButton.contains(target))) {
      return;
    }
    closeMenu();
  });

  // Capture phase, so Escape on the menu does not also open the pause screen.
  window.addEventListener('keydown', (event) => {
    if (!available) {
      return;
    }
    if (event.code === 'Escape' && !menu.hidden) {
      event.preventDefault();
      event.stopImmediatePropagation();
      closeMenu();
      return;
    }
    if (event.repeat || event.code !== 'KeyH' || !devTools.enabled || event.metaKey || event.ctrlKey || isTyping(event.target)) {
      return;
    }
    event.stopImmediatePropagation();
    if (shown) {
      collapse();
    } else {
      expand();
    }
  }, true);

  bindResize(shell, resize);
  bindSplit(shell, outliner, split);

  onSceneStructure(redraw);
  onSceneTransform(() => refreshBound(body, currentScene(game)));
  game.events.on('scene:enter', () => {
    syncNav();
    resetSceneEditor();
  });
  fillLevels(game, levelSelect);
  redraw();

  function show(): void {
    available = true;
    expand();
  }

  function hide(): void {
    available = false;
    shown = false;
    closeMenu();
    builder.close();
    setSceneEditorOpen(false);
  }

  function collapse(): void {
    shown = false;
    closeMenu();
    setSceneEditorOpen(false);
  }

  function expand(): void {
    shown = true;
    redraw();
  }

  function syncNav(): void {
    const location = game.location;
    if (!location) {
      return;
    }
    syncing = true;
    levelSelect.value = location.levelId;
    if (sceneSelect.dataset.level !== location.levelId) {
      const level = game.content.level(location.levelId);
      fillSelect(sceneSelect, (level?.scenes ?? []).map((scene) => ({ value: scene.id, label: scene.name })));
      sceneSelect.dataset.level = location.levelId;
    }
    sceneSelect.value = location.sceneId;
    syncing = false;
  }

  return { show, hide };
}

function renderList(game: Game, scene: SceneDef, query: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const needle = query.trim().toLowerCase();
  let shown = 0;
  for (const group of KINDS) {
    const all = rowsFor(scene, group.kind);
    const rows = all.filter((row) => needle.length === 0 || row.label.toLowerCase().includes(needle));
    if (rows.length === 0) {
      continue;
    }
    fragment.append(el('div', 'dock-group', el('span', '', group.title), el('span', 'dock-count', String(all.length))));
    for (const row of rows) {
      fragment.append(renderRow(game, scene, row));
      shown += 1;
    }
  }
  if (shown === 0) {
    fragment.append(el('p', 'dock-empty-line', needle.length > 0 ? 'No results' : 'This scene is empty'));
  }
  return fragment;
}

function renderRow(game: Game, scene: SceneDef, row: Row): HTMLDivElement {
  const selected = sceneEditor.selected;
  const isSelected = selected?.kind === row.selection.kind && selected.index === row.selection.index;
  const hidden = sceneEditor.hidden.has(row.key);
  const line = el('div', `dock-row kind-${row.selection.kind}`);
  line.classList.toggle('is-selected', isSelected);
  line.classList.toggle('is-hidden', hidden);

  const eye = iconButton(hidden ? 'eye-off' : 'eye', hidden ? 'Show in the scene' : 'Hide in the scene', () => toggleSceneItemHidden(row.key), 'dock-eye');
  const name = el('span', 'dock-row-name', row.label);
  name.title = row.label;
  line.append(el('span', 'dock-dot'), name);

  if (row.selection.kind === 'trigger') {
    const trigger = scene.triggers[row.selection.index];
    if (trigger) {
      const status = triggerStatus(game, trigger);
      if (status.spent) {
        line.append(badge('spent', 'muted', 'This one-time trigger already ran'));
      } else if (status.gated) {
        line.append(badge('hidden', 'warn', 'Its requires fail right now'));
      }
    }
  }
  line.append(eye);
  line.addEventListener('click', () => {
    selectSceneItem(row.selection);
    blurFocus();
  });
  return line;
}

function fillMenu(game: Game, menu: HTMLElement, closeMenu: () => void): void {
  menu.replaceChildren();
  const scene = currentScene(game);
  const item = (label: string, detail: string, onClick: () => void) => {
    const node = el('button', 'dock-menu-item', el('span', '', label), detail && el('small', '', detail));
    node.type = 'button';
    node.title = detail || label;
    node.addEventListener('click', () => {
      onClick();
      blurFocus();
    });
    return node;
  };
  menu.append(el('div', 'dock-menu-label', 'Place in this scene'));
  menu.append(
    item('Trigger', 'click box', () => {
      if (!scene) {
        return;
      }
      const selection = placeTrigger(scene, game.sceneDimensions);
      triggerDebug.visible = true;
      closeMenu();
      setSceneEditorOpen(true);
      selectSceneItem(selection);
    }),
    item('Text', 'label on the scene', () => {
      if (scene) {
        void reloadSelection(game, placeText(scene, game.sceneDimensions), closeMenu);
      }
    }),
  );

  const filter = el('input', 'dock-input dock-search');
  filter.type = 'search';
  filter.placeholder = 'Filter images';
  const images = el('div', 'dock-menu-images');
  const fill = () => {
    images.replaceChildren();
    const needle = filter.value.trim().toLowerCase();
    const groups = new Map<string, string[]>();
    for (const path of game.content.images()) {
      if (needle && !path.toLowerCase().includes(needle)) {
        continue;
      }
      const folder = path.split('/').filter(Boolean).slice(0, -1).join('/') || 'images';
      groups.set(folder, [...(groups.get(folder) ?? []), path]);
    }
    if (groups.size === 0) {
      images.append(el('div', 'dock-menu-label', 'No image'));
      return;
    }
    for (const folder of [...groups.keys()].sort((a, b) => a.localeCompare(b))) {
      images.append(el('div', 'dock-menu-label', folder.replace(/^\/?content\//, '')));
      for (const path of groups.get(folder) ?? []) {
        images.append(item(fileName(path), '', () => {
          if (scene) {
            void reloadSelection(game, placeCharacter(scene, path, game.sceneDimensions), closeMenu);
          }
        }));
      }
    }
  };
  filter.addEventListener('input', fill);
  fill();
  menu.append(el('div', 'dock-menu-label', 'Image'), filter, images);
}

async function reloadSelection(game: Game, selection: SceneSelection, closeMenu: () => void): Promise<void> {
  const location = game.location;
  if (!location) {
    return;
  }
  closeMenu();
  setSceneEditorOpen(true);
  await game.goTo(location.levelId, location.sceneId);
  selectSceneItem(selection);
}

function fillLevels(game: Game, select: HTMLSelectElement): void {
  const chapterTitle = new Map(game.content.chapters.map((chapter) => [chapter.id, chapter.title]));
  fillSelect(
    select,
    game.content.levels.map((level) => ({
      value: level.id,
      label: level.chapterId ? level.name || level.localId : level.label,
      group: level.chapterId ? chapterTitle.get(level.chapterId) ?? level.chapterId : 'Utility',
    })),
  );
}

function clampWidth(width: number): number {
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)));
}

function bindResize(shell: HTMLElement, handle: HTMLElement): void {
  handle.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    shell.classList.add('is-resizing');
    const move = (ev: PointerEvent) => {
      shell.style.width = `${clampWidth(window.innerWidth - ev.clientX)}px`;
      applyInset(shell);
    };
    const up = (ev: PointerEvent) => {
      handle.releasePointerCapture(ev.pointerId);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      shell.classList.remove('is-resizing');
      prefs.width = clampWidth(shell.getBoundingClientRect().width);
      savePrefs();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  });
}

function bindSplit(shell: HTMLElement, outliner: HTMLElement, handle: HTMLElement): void {
  handle.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    const move = (ev: PointerEvent) => {
      const top = outliner.getBoundingClientRect().top;
      const bottom = shell.getBoundingClientRect().bottom;
      const height = Math.min(bottom - top - 180, Math.max(120, ev.clientY - top));
      outliner.style.flex = '0 0 auto';
      outliner.style.height = `${height}px`;
    };
    const up = (ev: PointerEvent) => {
      handle.releasePointerCapture(ev.pointerId);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      prefs.outlinerHeight = Math.round(outliner.getBoundingClientRect().height);
      savePrefs();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  });
  // Double-click puts the split back to its default.
  handle.addEventListener('dblclick', () => {
    outliner.style.flex = '';
    outliner.style.height = '';
    prefs.outlinerHeight = null;
    savePrefs();
  });
}

let insetWidth = -1;

/** Leaves the scene the width that is not covered by the editor. */
function applyInset(shell: HTMLElement | null): void {
  const host = document.querySelector('#app');
  if (!(host instanceof HTMLElement)) {
    return;
  }
  const width = shell ? Math.round(shell.getBoundingClientRect().width) : 0;
  if (width === insetWidth) {
    return;
  }
  insetWidth = width;
  host.style.width = width > 0 ? `calc(100% - ${width}px)` : '';
  window.dispatchEvent(new Event('resize'));
}

function currentScene(game: Game): SceneDef | null {
  const location = game.location;
  if (!location) {
    return null;
  }
  const level = game.content.level(location.levelId);
  return level ? game.content.scene(level, location.sceneId) : null;
}
