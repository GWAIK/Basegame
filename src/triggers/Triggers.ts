import { Container, Graphics, Text } from 'pixi.js';
import type { TriggerDef } from '../content/types';
import { devTools } from '../debug/devTools';
import { setTriggerSelection, triggerDebug } from '../debug/triggerDebug';
import { notifySceneTransform, sceneEditor, selectSceneItem } from '../editor/sceneEditor';
import { GAME_FONTS } from '../theme/fonts';
import { COLOR, CSS, drawActionButton, drawActionOutline, RADIUS, SHADOW } from '../theme/palette';

const MIN_SIZE = 32;
const HANDLE_SCREEN = 14;

type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface Drag {
  handle: Handle | null;
  pointerX: number;
  pointerY: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  cursor: string;
}

/**
 * Click boxes for one scene.
 * Parent root to the scene, then set onActivate to what a click does.
 * A trigger with a label draws a button. Without a label the box stays invisible.
 * With the editor dock's Show boxes on, a click selects a box instead:
 * drag the box to move it, drag a handle to resize it.
 */
export class Triggers {
  readonly root = new Container();
  onActivate: ((trigger: TriggerDef) => void) | null = null;

  private readonly definitions: readonly TriggerDef[];
  private readonly faces = new Container();
  private readonly debugLayer = new Container();
  private selected: TriggerDef | null = null;
  private drag: Drag | null = null;
  private hovered: string | null = null;
  private faceKey = '';
  private debugKey = '';
  private hiddenKey = '';
  private hiddenTriggerIds: ReadonlySet<string> = new Set();
  private lockedTriggerIds: ReadonlySet<string> = new Set();
  private spentTriggerIds: ReadonlySet<string> = new Set();
  private gatedTriggerIds: ReadonlySet<string> = new Set();
  private shown = false;
  private drawnScale = 0;

  constructor(definitions: readonly TriggerDef[]) {
    this.definitions = definitions;
    this.root.label = 'triggers';
    this.root.eventMode = 'none';
    this.faces.label = 'buttons';
    this.debugLayer.label = 'trigger-debug';
    this.debugLayer.visible = false;
    this.root.addChild(this.faces, this.debugLayer);
  }

  get isDragging(): boolean {
    return this.drag !== null;
  }

  /** Screen point. Runs the trigger's action, or edits it while boxes are shown. */
  pointerDown(screenX: number, screenY: number): void {
    const local = this.toLocal(screenX, screenY);
    if (!local) {
      return;
    }
    if (!this.editing) {
      const hit = this.bodyAt(local.x, local.y);
      if (hit) {
        this.onActivate?.(hit);
      }
      return;
    }

    if (this.selected) {
      const handle = this.handleAt(local.x, local.y, this.selected);
      if (handle) {
        this.drag = this.beginDrag(this.selected, local.x, local.y, handle);
        return;
      }
    }

    const hit = this.bodyAt(local.x, local.y);
    if (!hit) {
      this.clearSelection();
      selectSceneItem(null);
      this.redraw(this.drawnScale || 1);
      return;
    }
    this.selected = hit;
    this.drag = this.beginDrag(hit, local.x, local.y, null);
    const index = this.definitions.indexOf(hit);
    if (index !== -1) {
      selectSceneItem({ kind: 'trigger', index });
    }
    this.publish();
    this.redraw(this.drawnScale || 1);
  }

  /** Screen point. Returns the CSS cursor to show, or null. */
  pointerMove(screenX: number, screenY: number): string | null {
    const local = this.toLocal(screenX, screenY);
    if (!local) {
      return null;
    }
    if (this.drag && this.selected) {
      this.applyDrag(this.selected, this.drag, local.x, local.y);
      this.publish();
      notifySceneTransform();
      this.redraw(this.drawnScale || 1);
      return this.drag.cursor;
    }
    if (!this.editing) {
      const hit = this.bodyAt(local.x, local.y);
      this.hovered = hit?.label ? hit.id : null;
      return hit ? 'pointer' : null;
    }
    if (this.selected) {
      const handle = this.handleAt(local.x, local.y, this.selected);
      if (handle) {
        return cursorFor(handle);
      }
    }
    return this.bodyAt(local.x, local.y) ? 'move' : null;
  }

  pointerUp(): void {
    if (!this.drag || !this.selected) {
      this.drag = null;
      return;
    }
    const trigger = this.selected;
    trigger.x = Math.round(trigger.x);
    trigger.y = Math.round(trigger.y);
    trigger.width = Math.max(MIN_SIZE, Math.round(trigger.width));
    trigger.height = Math.max(MIN_SIZE, Math.round(trigger.height));
    this.drag = null;
    this.publish();
    notifySceneTransform();
    this.redraw(this.drawnScale || 1);
  }

  /** Hides these trigger ids in the scene view. An empty set shows them all. */
  setHiddenTriggers(ids: ReadonlySet<string>): void {
    const key = [...ids].sort().join('|');
    if (key === this.hiddenKey) {
      return;
    }
    this.hiddenKey = key;
    this.hiddenTriggerIds = ids;
    this.faceKey = '';
    this.debugKey = '';
    if (this.shown) {
      this.redraw(this.drawnScale || 1);
    }
  }

  /** Call every frame after the scene has been scaled. */
  sync(sceneScale: number): void {
    const scale = sceneScale > 0 ? sceneScale : 1;
    if (this.editing) {
      this.hovered = null;
    }
    this.drawFaces(scale);
    if (!this.editing) {
      if (this.shown || this.selected) {
        this.shown = false;
        this.debugKey = '';
        this.debugLayer.visible = false;
        this.debugLayer.removeChildren().forEach((child) => child.destroy({ children: true }));
        this.drag = null;
        this.clearSelection();
      }
      return;
    }
    this.syncEditorSelection();
    this.debugLayer.visible = true;
    const key = this.computeDebugKey(scale);
    if (!this.shown || key !== this.debugKey) {
      this.shown = true;
      this.debugKey = key;
      this.redraw(scale);
    }
  }

  /** Drops the debug selection. The container itself is destroyed with the scene. */
  dispose(): void {
    this.drag = null;
    this.clearSelection();
  }

  /** Hides triggers that are locked by gameplay progression. */
  setLockedTriggers(ids: ReadonlySet<string>): void {
    this.lockedTriggerIds = ids;
    this.invalidate();
  }

  /** Hides triggers whose "requires" fails. Kept apart from the editor's hidden set. */
  setGatedTriggers(ids: ReadonlySet<string>): void {
    const key = [...ids].sort().join('|');
    if (key === [...this.gatedTriggerIds].sort().join('|')) {
      return;
    }
    this.gatedTriggerIds = ids;
    this.invalidate();
  }

  /** Hides triggers that already ran this session. */
  setSpentTriggers(ids: ReadonlySet<string>): void {
    this.spentTriggerIds = ids;
    this.invalidate();
  }

  /** A one-time trigger just ran. It no longer draws or accepts a click. */
  consume(id: string): void {
    if (this.spentTriggerIds.has(id)) {
      return;
    }
    this.spentTriggerIds = new Set(this.spentTriggerIds).add(id);
    this.invalidate();
  }

  /** Puts a spent trigger back, for the dev tool's one-time switch. */
  release(id: string): void {
    if (!this.spentTriggerIds.has(id)) {
      return;
    }
    const next = new Set(this.spentTriggerIds);
    next.delete(id);
    this.spentTriggerIds = next;
    this.invalidate();
  }

  private invalidate(): void {
    this.faceKey = '';
    this.debugKey = '';
    if (this.shown) {
      this.redraw(this.drawnScale || 1);
    }
  }

  private isHidden(trigger: TriggerDef): boolean {
    return this.lockedTriggerIds.has(trigger.id)
      || this.hiddenTriggerIds.has(trigger.id)
      || this.spentTriggerIds.has(trigger.id)
      || this.gatedTriggerIds.has(trigger.id);
  }

  private get editing(): boolean {
    return devTools.enabled && triggerDebug.visible;
  }

  private toLocal(screenX: number, screenY: number): { x: number; y: number } | null {
    const scene = this.root.parent?.parent;
    if (!scene) {
      return null;
    }
    return this.root.toLocal({ x: screenX, y: screenY }, scene.parent?.parent ?? undefined);
  }

  private bodyAt(x: number, y: number): TriggerDef | null {
    for (let index = this.definitions.length - 1; index >= 0; index -= 1) {
      const trigger = this.definitions[index];
      if (!trigger || this.isHidden(trigger)) {
        continue;
      }
      const insideX = Math.abs(x - trigger.x) <= trigger.width / 2;
      const insideY = Math.abs(y - trigger.y) <= trigger.height / 2;
      if (insideX && insideY) {
        return trigger;
      }
    }
    return null;
  }

  private handleAt(x: number, y: number, trigger: TriggerDef): Handle | null {
    const reach = HANDLE_SCREEN / (this.drawnScale || 1);
    for (const handle of HANDLES) {
      const point = handlePoint(trigger, handle);
      if (Math.abs(x - point.x) <= reach && Math.abs(y - point.y) <= reach) {
        return handle;
      }
    }
    return null;
  }

  private beginDrag(trigger: TriggerDef, x: number, y: number, handle: Handle | null): Drag {
    const edges = edgesOf(trigger);
    return {
      handle,
      pointerX: x,
      pointerY: y,
      left: edges.left,
      top: edges.top,
      right: edges.right,
      bottom: edges.bottom,
      cursor: handle ? cursorFor(handle) : 'move',
    };
  }

  private applyDrag(trigger: TriggerDef, drag: Drag, x: number, y: number): void {
    const dx = x - drag.pointerX;
    const dy = y - drag.pointerY;
    if (!drag.handle) {
      const width = drag.right - drag.left;
      const height = drag.bottom - drag.top;
      trigger.x = drag.left + width / 2 + dx;
      trigger.y = drag.top + height / 2 + dy;
      return;
    }

    let left = drag.left;
    let right = drag.right;
    let top = drag.top;
    let bottom = drag.bottom;
    if (drag.handle.includes('w')) {
      left += dx;
    }
    if (drag.handle.includes('e')) {
      right += dx;
    }
    if (drag.handle.includes('n')) {
      top += dy;
    }
    if (drag.handle.includes('s')) {
      bottom += dy;
    }
    if (right - left < MIN_SIZE) {
      if (drag.handle.includes('w')) {
        left = right - MIN_SIZE;
      } else {
        right = left + MIN_SIZE;
      }
    }
    if (bottom - top < MIN_SIZE) {
      if (drag.handle.includes('n')) {
        top = bottom - MIN_SIZE;
      } else {
        bottom = top + MIN_SIZE;
      }
    }
    trigger.x = (left + right) / 2;
    trigger.y = (top + bottom) / 2;
    trigger.width = right - left;
    trigger.height = bottom - top;
  }

  private publish(): void {
    setTriggerSelection(this.selected ? rectOf(this.selected) : null);
  }

  private clearSelection(): void {
    if (!this.selected && !triggerDebug.selected) {
      return;
    }
    this.selected = null;
    setTriggerSelection(null);
  }

  private drawFaces(sceneScale: number): void {
    const labeled = this.definitions.filter((trigger) => trigger.label && !this.isHidden(trigger));
    const key =
      labeled
        .map((trigger) => `${trigger.id}:${trigger.x}:${trigger.y}:${trigger.width}:${trigger.height}:${trigger.label}`)
        .join('|') + `|${this.hovered ?? ''}|${sceneScale}`;
    if (key === this.faceKey) {
      return;
    }
    this.faceKey = key;
    this.faces.removeChildren().forEach((child) => child.destroy({ children: true }));
    for (const trigger of labeled) {
      this.faces.addChild(drawButton(trigger, trigger.id === this.hovered));
    }
  }

  private redraw(sceneScale: number): void {
    this.drawnScale = sceneScale;
    this.debugLayer.removeChildren().forEach((child) => child.destroy({ children: true }));
    const visible = this.definitions.filter((trigger) => !this.isHidden(trigger));
    const ordered = [
      ...visible.filter((trigger) => trigger !== this.selected),
      ...(this.selected && visible.includes(this.selected) ? [this.selected] : []),
    ];
    const showHandles = !sceneEditor.open;
    for (const trigger of ordered) {
      this.debugLayer.addChild(drawTrigger(trigger, trigger === this.selected && showHandles, sceneScale));
    }
  }

  private syncEditorSelection(): void {
    const selection = sceneEditor.selected;
    const next =
      selection?.kind === 'trigger' ? (this.definitions[selection.index] ?? null) : null;
    if (next !== this.selected) {
      this.selected = next;
      this.publish();
    }
  }

  private computeDebugKey(sceneScale: number): string {
    const visible = this.definitions.filter((trigger) => !this.isHidden(trigger));
    return (
      visible
        .map((trigger) => `${trigger.id}:${trigger.x}:${trigger.y}:${trigger.width}:${trigger.height}:${trigger === this.selected ? 1 : 0}`)
        .join('|') + `|${sceneEditor.open ? 1 : 0}|${sceneScale}`
    );
  }
}

const HANDLES: readonly Handle[] = ['nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w'];

function rectOf(trigger: TriggerDef) {
  return {
    id: trigger.id,
    x: Math.round(trigger.x),
    y: Math.round(trigger.y),
    width: Math.round(trigger.width),
    height: Math.round(trigger.height),
  };
}

function edgesOf(trigger: TriggerDef): { left: number; top: number; right: number; bottom: number } {
  return {
    left: trigger.x - trigger.width / 2,
    top: trigger.y - trigger.height / 2,
    right: trigger.x + trigger.width / 2,
    bottom: trigger.y + trigger.height / 2,
  };
}

function handlePoint(trigger: TriggerDef, handle: Handle): { x: number; y: number } {
  const { left, top, right, bottom } = edgesOf(trigger);
  const x = handle.includes('w') ? left : handle.includes('e') ? right : trigger.x;
  const y = handle.includes('n') ? top : handle.includes('s') ? bottom : trigger.y;
  return { x, y };
}

function cursorFor(handle: Handle): string {
  if (handle === 'nw' || handle === 'se') {
    return 'nwse-resize';
  }
  if (handle === 'ne' || handle === 'sw') {
    return 'nesw-resize';
  }
  if (handle === 'n' || handle === 's') {
    return 'ns-resize';
  }
  return 'ew-resize';
}

function drawButton(trigger: TriggerDef, hovered: boolean): Container {
  const { left, top } = edgesOf(trigger);
  const id = trigger.id.toLowerCase();
  const isIconOnly = Math.abs(trigger.width - trigger.height) <= 24 && trigger.width <= 120;
  const isPrimary = id === 'play' || id.startsWith('play-') || (trigger.label ?? '').toLowerCase().includes('focus');

  if (id.includes('shop') && !isIconOnly) {
    return drawShopWithLabel(trigger, hovered, left);
  }

  const box = new Graphics();
  if (isPrimary) {
    drawActionButton(box, left, top, trigger.width - SHADOW, trigger.height - SHADOW, RADIUS, hovered);
  } else {
    drawActionOutline(box, left, top, trigger.width - SHADOW, trigger.height - SHADOW, hovered);
  }

  const root = new Container();
  root.addChild(box);

  if (isIconOnly) {
    root.addChild(drawButtonIcon(id, trigger.x, trigger.y, Math.min(trigger.width, trigger.height) * 0.24, hovered));
    return root;
  }

  const labelText = trigger.label ?? '';
  const label = new Text({
    text: labelText,
    anchor: 0.5,
    style: {
      fill: CSS.ink,
      fontFamily: GAME_FONTS.cozy,
      fontWeight: '700',
      fontSize: Math.max(18, Math.min(30, trigger.height * 0.38)),
      letterSpacing: 0.5,
    },
  });

  if (isPrimary) {
    const iconSize = Math.max(10, Math.min(15, trigger.height * 0.19));
    const gap = 14;
    const totalW = iconSize * 1.4 + gap + label.width;
    const startX = trigger.x - totalW / 2;
    const playIcon = new Graphics();
    const ix = startX + iconSize * 0.6;
    const iy = trigger.y;
    playIcon
      .poly([
        ix - iconSize * 0.55,
        iy - iconSize * 0.75,
        ix + iconSize * 0.85,
        iy,
        ix - iconSize * 0.55,
        iy + iconSize * 0.75,
      ])
      .fill({ color: CSS.ink });
    label.position.set(startX + iconSize * 1.4 + gap + label.width / 2, trigger.y);
    // The yellow face sinks onto its shadow under the pointer; the words and the arrow go with it.
    const sink = hovered ? SHADOW - 1 : 0;
    playIcon.position.set(sink - SHADOW / 2, sink - SHADOW / 2);
    label.position.x += sink - SHADOW / 2;
    label.position.y += sink - SHADOW / 2;
    root.addChild(playIcon, label);
  } else {
    label.position.set(trigger.x, trigger.y);
    root.addChild(label);
  }

  return root;
}

/** Circular shop button, with its name sitting to the right. The whole row stays clickable. */
function drawShopWithLabel(trigger: TriggerDef, hovered: boolean, left: number): Container {
  const diameter = Math.min(trigger.height, trigger.width);
  const cx = left + diameter / 2;
  const cy = trigger.y;
  const plate = new Graphics();
  drawActionOutline(plate, left, cy - diameter / 2, diameter - SHADOW, diameter - SHADOW, hovered);
  const caption = new Text({
    text: trigger.label?.trim() || 'Shop',
    anchor: { x: 0, y: 0.5 },
    style: {
      fill: CSS.ink,
      fontFamily: GAME_FONTS.cozy,
      fontWeight: '700',
      fontSize: Math.max(26, Math.min(36, diameter * 0.4)),
      letterSpacing: 0.4,
    },
  });
  caption.position.set(cx + diameter / 2 + 22, cy);
  const root = new Container();
  root.addChild(plate, drawButtonIcon('shop', cx, cy, diameter * 0.24, hovered), caption);
  return root;
}

function drawButtonIcon(id: string, cx: number, cy: number, r: number, hovered: boolean): Graphics {
  const icon = new Graphics();
  const color = CSS.ink;
  const strokeWidth = Math.max(2.5, r * 0.18);

  if (id.includes('setting')) {
    // A real cog, one outline: 8 square-ish teeth on a ring, a round hole in the middle.
    // The old one was spokes around a circle and read as a sun.
    const teeth = 8;
    const outer = r * 1.08;
    const inner = r * 0.8;
    const step = (Math.PI * 2) / teeth;
    const points: number[] = [];
    for (let i = 0; i < teeth; i += 1) {
      const a = i * step - Math.PI / 2;
      const base = step * 0.27;
      const top = step * 0.18;
      points.push(
        cx + Math.cos(a - base) * inner, cy + Math.sin(a - base) * inner,
        cx + Math.cos(a - top) * outer, cy + Math.sin(a - top) * outer,
        cx + Math.cos(a + top) * outer, cy + Math.sin(a + top) * outer,
        cx + Math.cos(a + base) * inner, cy + Math.sin(a + base) * inner,
      );
    }
    icon.poly(points, true).fill({ color: hovered ? COLOR.action : COLOR.paper }).stroke({ color, width: strokeWidth, join: 'miter' });
    icon.circle(cx, cy, r * 0.34).stroke({ color, width: strokeWidth });
    return icon;
  }

  if (id.includes('shop')) {
    // The usual shopping bag (as in Lucide and Material): flared top, fold line, handle dipping into the bag.
    // Drawn on a 24-unit grid centred on (12, 12), the same footprint as the gear and power icons.
    const unit = r * 0.098;
    const x = (gx: number) => cx + (gx - 12) * unit;
    const y = (gy: number) => cy + (gy - 12) * unit;
    const line = { color, width: strokeWidth, cap: 'round', join: 'round' } as const;
    icon
      .poly([x(6), y(2), x(18), y(2), x(21), y(6), x(21), y(22), x(3), y(22), x(3), y(6)], true)
      .stroke(line);
    icon.moveTo(x(3), y(6)).lineTo(x(21), y(6)).stroke(line);
    icon
      .moveTo(x(16), y(10))
      .arc(x(12), y(10), 4 * unit, 0, Math.PI)
      .stroke(line);
    return icon;
  }

  if (id.includes('quit') || id.includes('power') || id.includes('exit')) {
    const a0 = -Math.PI * 0.22;
    const a1 = Math.PI * 1.22;
    icon
      .moveTo(cx + Math.cos(a0) * r * 0.82, cy + r * 0.06 + Math.sin(a0) * r * 0.82)
      .arc(cx, cy + r * 0.06, r * 0.82, a0, a1)
      .stroke({
        color,
        width: strokeWidth,
        cap: 'round',
      });
    icon
      .moveTo(cx, cy - r * 0.95)
      .lineTo(cx, cy - r * 0.1)
      .stroke({ color, width: strokeWidth, cap: 'round' });
    return icon;
  }

  if (id.includes('back')) {
    icon
      .moveTo(cx + r * 0.55, cy)
      .lineTo(cx - r * 0.55, cy)
      .moveTo(cx - r * 0.1, cy - r * 0.5)
      .lineTo(cx - r * 0.6, cy)
      .lineTo(cx - r * 0.1, cy + r * 0.5)
      .stroke({ color, width: strokeWidth, cap: 'round', join: 'round' });
    return icon;
  }

  icon
    .poly([cx - r * 0.45, cy - r * 0.65, cx + r * 0.75, cy, cx - r * 0.45, cy + r * 0.65])
    .fill({ color });
  return icon;
}

function drawTrigger(trigger: TriggerDef, selected: boolean, sceneScale: number): Container {
  const { left, top } = edgesOf(trigger);
  const color = selected ? 0xffe14a : 0x3dff9a;
  const box = new Graphics();
  box
    .rect(left, top, trigger.width, trigger.height)
    .fill({ color, alpha: selected ? 0.2 : 0.16 })
    .stroke({ color, width: Math.max(2, 2 / sceneScale), alpha: 0.95 });

  const label = new Text({
    text: trigger.id,
    anchor: 0.5,
    style: {
      fill: selected ? '#fff6cc' : '#d8ffe9',
      fontFamily: 'system-ui, sans-serif',
      fontSize: Math.max(16, 18 / sceneScale),
    },
  });
  label.position.set(trigger.x, trigger.y);
  const pad = 8;
  const plate = new Graphics();
  plate
    .roundRect(
      trigger.x - label.width / 2 - pad,
      trigger.y - label.height / 2 - pad,
      label.width + pad * 2,
      label.height + pad * 2,
      4,
    )
    .fill({ color: 0x062016, alpha: 0.88 });

  const root = new Container();
  root.addChild(box, plate, label);
  if (selected) {
    const size = HANDLE_SCREEN / sceneScale;
    const handles = new Graphics();
    for (const handle of HANDLES) {
      const point = handlePoint(trigger, handle);
      handles
        .rect(point.x - size / 2, point.y - size / 2, size, size)
        .fill({ color: 0xffffff })
        .stroke({ color: 0x1a1404, width: Math.max(1, 1 / sceneScale) });
    }
    root.addChild(handles);
  }
  return root;
}
