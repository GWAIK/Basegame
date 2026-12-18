/**
 * Small DOM helpers shared by the editor dock panels. Plain DOM, no framework,
 * so the dock loads with the game and never restyles it.
 */

type Child = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  for (const child of children) {
    if (child) {
      node.append(child);
    }
  }
  return node;
}

export function button(label: string, onClick: () => void, className = 'dock-btn', title = ''): HTMLButtonElement {
  const node = el('button', className, label);
  node.type = 'button';
  if (title) {
    node.title = title;
  }
  node.addEventListener('click', () => {
    onClick();
    blurFocus();
  });
  return node;
}

/** A row of buttons. */
export function actions(...buttons: HTMLElement[]): HTMLDivElement {
  return el('div', 'dock-actions', ...buttons);
}

export function hint(text: string): HTMLParagraphElement {
  return el('p', 'dock-hint', text);
}

export function heading(title: string, subtitle = ''): HTMLDivElement {
  return el('div', 'dock-heading', el('p', 'dock-heading-title', title), subtitle && el('p', 'dock-heading-sub', subtitle));
}

/** Open sections remember themselves across redraws and reloads. */
export function section(id: string, title: string, fill: (body: HTMLElement) => void, openByDefault = true): HTMLElement {
  const open = prefs.sections[id] ?? openByDefault;
  const root = el('section', 'dock-section');
  root.classList.toggle('is-open', open);
  const head = el('button', 'dock-section-head', el('span', 'dock-caret'), el('span', '', title));
  head.type = 'button';
  const body = el('div', 'dock-section-body');
  let filled = false;
  const ensure = () => {
    if (!filled) {
      fill(body);
      filled = true;
    }
  };
  if (open) {
    ensure();
  }
  head.addEventListener('click', () => {
    const next = !root.classList.contains('is-open');
    root.classList.toggle('is-open', next);
    prefs.sections[id] = next;
    savePrefs();
    if (next) {
      ensure();
    }
    blurFocus();
  });
  root.append(head, body);
  return root;
}

function field(label: string, control: HTMLElement, extra?: HTMLElement): HTMLLabelElement {
  const caption = el('span', 'dock-field-label', label);
  caption.title = label;
  const node = el('label', 'dock-field', caption, control, extra);
  return node;
}

export function textField(label: string, value: string, onInput: (value: string) => void, bind = ''): HTMLLabelElement {
  const input = el('input', 'dock-input');
  input.type = 'text';
  input.value = value;
  input.autocomplete = 'off';
  input.spellcheck = false;
  if (bind) {
    input.dataset.bind = bind;
  }
  input.addEventListener('input', () => onInput(input.value));
  return field(label, input);
}

/**
 * A number. Drag the label left or right to scrub it, Shift for ten steps at a time.
 * Arrow keys work in the box as usual.
 */
export function numberField(
  label: string,
  value: number,
  onInput: (value: number) => void,
  options: { step?: number; min?: number; max?: number; bind?: string } = {},
): HTMLLabelElement {
  const step = options.step ?? 1;
  const input = el('input', 'dock-input dock-number');
  input.type = 'number';
  input.step = String(step);
  if (options.min !== undefined) {
    input.min = String(options.min);
  }
  if (options.max !== undefined) {
    input.max = String(options.max);
  }
  input.value = formatNumber(value, step);
  if (options.bind) {
    input.dataset.bind = options.bind;
  }
  const clamp = (next: number) => Math.min(options.max ?? Infinity, Math.max(options.min ?? -Infinity, next));
  input.addEventListener('input', () => {
    const next = Number(input.value);
    if (input.value !== '' && Number.isFinite(next)) {
      onInput(clamp(next));
    }
  });
  const node = field(label, input);
  const caption = node.firstElementChild as HTMLElement;
  caption.classList.add('is-scrub');
  caption.title = `${label}: drag to change, Shift for x10`;
  caption.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    caption.setPointerCapture(event.pointerId);
    const startX = event.clientX;
    const startValue = Number(input.value) || 0;
    const move = (ev: PointerEvent) => {
      const pixels = ev.clientX - startX;
      const steps = Math.round(pixels / 3) * (ev.shiftKey ? 10 : 1);
      const next = clamp(roundTo(startValue + steps * step, step));
      input.value = formatNumber(next, step);
      // Same path as typing, so listeners on the field hear it too.
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const up = (ev: PointerEvent) => {
      caption.releasePointerCapture(ev.pointerId);
      caption.removeEventListener('pointermove', move);
      caption.removeEventListener('pointerup', up);
    };
    caption.addEventListener('pointermove', move);
    caption.addEventListener('pointerup', up);
  });
  return node;
}

/** A slider with its value printed next to it. */
export function rangeField(
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  onInput: (value: number) => void,
): HTMLLabelElement {
  const input = el('input', 'dock-range');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  const readout = el('output', 'dock-readout', formatNumber(value, step));
  input.addEventListener('input', () => {
    const next = Number(input.value);
    readout.textContent = formatNumber(next, step);
    onInput(next);
  });
  const node = field(label, input, readout);
  node.classList.add('has-readout');
  return node;
}

export function colorField(label: string, value: string, onInput: (value: string) => void): HTMLLabelElement {
  const input = el('input', 'dock-color');
  input.type = 'color';
  input.value = value;
  const readout = el('output', 'dock-readout', value);
  input.addEventListener('input', () => {
    readout.textContent = input.value;
    onInput(input.value);
  });
  const node = field(label, input, readout);
  node.classList.add('has-readout');
  return node;
}

export function toggleField(label: string, checked: boolean, onChange: (value: boolean) => void): HTMLLabelElement {
  const input = el('input', 'dock-toggle');
  input.type = 'checkbox';
  input.checked = checked;
  input.addEventListener('change', () => {
    onChange(input.checked);
    blurFocus();
  });
  const node = field(label, el('span', 'dock-toggle-wrap', input));
  node.classList.add('is-toggle');
  return node;
}

export function selectField(
  label: string,
  choices: readonly { value: string; label: string; group?: string }[],
  value: string,
  onChange: (value: string) => void,
): HTMLLabelElement {
  const select = el('select', 'dock-input');
  fillSelect(select, choices);
  select.value = value;
  select.addEventListener('change', () => {
    onChange(select.value);
    blurFocus();
  });
  return field(label, select);
}

export function fillSelect(
  select: HTMLSelectElement,
  choices: readonly { value: string; label: string; group?: string }[],
): void {
  select.replaceChildren();
  const groups = new Map<string, HTMLOptGroupElement>();
  for (const choice of choices) {
    const option = el('option', '', choice.label);
    option.value = choice.value;
    option.title = choice.value;
    if (!choice.group) {
      select.append(option);
      continue;
    }
    let group = groups.get(choice.group);
    if (!group) {
      group = el('optgroup');
      group.label = choice.group;
      groups.set(choice.group, group);
      select.append(group);
    }
    group.append(option);
  }
}

/** Read-only text with a copy button. The text is re-read on each copy. */
export function snippet(read: () => string, rows = 3): { root: HTMLElement; refresh: () => void } {
  const area = el('textarea', 'dock-snippet');
  area.readOnly = true;
  area.rows = rows;
  area.spellcheck = false;
  const refresh = () => {
    if (document.activeElement !== area) {
      area.value = read();
    }
  };
  refresh();
  const copy = copyButton(read, () => {
    area.focus();
    area.select();
  });
  return { root: el('div', 'dock-snippet-wrap', area, copy), refresh };
}

export function copyButton(read: () => string, onFail: () => void, label = 'Copy'): HTMLButtonElement {
  const node = el('button', 'dock-btn dock-btn-small', label);
  node.type = 'button';
  node.addEventListener('click', () => {
    const text = read();
    blurFocus();
    if (!text) {
      return;
    }
    void copyText(text).then((copied) => {
      if (!copied) {
        onFail();
      }
      node.textContent = copied ? 'Copied' : 'Select it';
      node.classList.toggle('is-done', copied);
      window.setTimeout(() => {
        node.textContent = label;
        node.classList.remove('is-done');
      }, 1200);
    });
  });
  return node;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** A small colored tag, for trigger states and counts. */
export function badge(text: string, tone: 'muted' | 'good' | 'warn' | 'bad' | 'info' = 'muted', title = ''): HTMLSpanElement {
  const node = el('span', `dock-badge is-${tone}`, text);
  if (title) {
    node.title = title;
  }
  return node;
}

export function formatNumber(value: number, step: number): string {
  if (step >= 1) {
    return String(Math.round(value));
  }
  const digits = Math.min(4, Math.max(0, Math.ceil(-Math.log10(step))));
  return String(Number(value.toFixed(digits)));
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function blurFocus(): void {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

export function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

export function fileName(path: string | null): string {
  if (!path) {
    return '';
  }
  const parts = path.split('/');
  return parts[parts.length - 1] ?? path;
}

const SVG = 'http://www.w3.org/2000/svg';

/** Icons drawn as 16×16 strokes. */
export function icon(name: 'chevron-right' | 'chevron-left' | 'eye' | 'eye-off' | 'plus' | 'cursor' | 'chat' | 'close' | 'warn'): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'dock-icon');
  const paths: Record<typeof name, string[]> = {
    'chevron-right': ['M6 3 L11 8 L6 13'],
    'chevron-left': ['M10 3 L5 8 L10 13'],
    eye: ['M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z', 'M8 6.2A1.8 1.8 0 1 1 8 9.8 1.8 1.8 0 1 1 8 6.2Z'],
    'eye-off': ['M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z', 'M3 13 L13 3'],
    plus: ['M8 3 V13', 'M3 8 H13'],
    cursor: ['M3.5 2.5 L12.5 8 L8.4 9 L10.6 13.2 L9 14 L6.8 9.8 L3.5 12.5 Z'],
    chat: ['M2.5 3.5 H13.5 V10.5 H7 L4 13 V10.5 H2.5 Z'],
    close: ['M4 4 L12 12', 'M12 4 L4 12'],
    warn: ['M8 2 L14.5 13.5 H1.5 Z', 'M8 6.5 V9.5', 'M8 11.3 V11.6'],
  };
  for (const d of paths[name]) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.4');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
  }
  return svg;
}

export function iconButton(
  name: Parameters<typeof icon>[0],
  title: string,
  onClick: () => void,
  className = 'dock-icon-btn',
): HTMLButtonElement {
  const node = el('button', className, icon(name));
  node.type = 'button';
  node.title = title;
  node.setAttribute('aria-label', title);
  node.addEventListener('click', (event) => {
    event.stopPropagation();
    onClick();
    blurFocus();
  });
  return node;
}

/**
 * Dock layout and open sections, kept in localStorage. This is editor comfort only:
 * nothing of the game is stored, so it is not a save.
 */
export type DockTab = 'details' | 'play' | 'state';

interface DockPrefs {
  width: number;
  outlinerHeight: number | null;
  tab: DockTab;
  sections: Record<string, boolean>;
}

const PREFS_KEY = 'focus-iris-dev-dock';

export const prefs: DockPrefs = loadPrefs();

function loadPrefs(): DockPrefs {
  const fallback: DockPrefs = { width: 340, outlinerHeight: null, tab: 'details', sections: {} };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<DockPrefs>;
    return {
      width: typeof parsed.width === 'number' ? parsed.width : fallback.width,
      outlinerHeight: typeof parsed.outlinerHeight === 'number' ? parsed.outlinerHeight : null,
      tab: parsed.tab === 'play' || parsed.tab === 'state' ? parsed.tab : 'details',
      sections: typeof parsed.sections === 'object' && parsed.sections ? parsed.sections : {},
    };
  } catch {
    return fallback;
  }
}

export function savePrefs(): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Storage may be off. The dock still works, it just forgets its layout.
  }
}
