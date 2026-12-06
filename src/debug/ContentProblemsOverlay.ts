/**
 * Lists content mistakes on screen during development, so whoever edited a
 * level.json sees what is wrong without opening the console.
 * The editor dock's warning button opens and closes it again.
 */
let panel: HTMLElement | null = null;

export function showContentProblems(problems: readonly string[]): void {
  if (problems.length === 0 || panel) {
    return;
  }

  const root = document.createElement('div');
  root.className = 'content-problems';
  root.setAttribute('role', 'alert');

  const head = document.createElement('header');
  const title = document.createElement('strong');
  title.textContent = `Content problems (${problems.length})`;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.addEventListener('click', hideContentProblems);
  head.append(title, close);

  const list = document.createElement('ul');
  for (const problem of problems) {
    const item = document.createElement('li');
    item.textContent = problem;
    list.appendChild(item);
  }

  root.append(head, list);
  document.body.appendChild(root);
  panel = root;
}

export function hideContentProblems(): void {
  panel?.remove();
  panel = null;
}

export function toggleContentProblems(problems: readonly string[]): void {
  if (panel) {
    hideContentProblems();
  } else {
    showContentProblems(problems);
  }
}
