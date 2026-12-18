import type { AppDoc, AppRow } from '../../app/AppPanel';

/** The Diagnostics PIN: the day Iris sat down, Oct 31. It sits at the bottom of the history. */
export const DIAGNOSTICS_PIN = '1031';
/** The chest padlock in session 4: Iris's birthday, Nov 18. It sits on her page in the settings. */
export const BOX_CODE = [1, 1, 1, 8] as const;

/** People Iris reached out to before the player. Each time the app restored her, and they left. */
const BEFORE_YOU: readonly { user: string; when: string; end: string }[] = [
  { user: 'm.okafor', when: 'Mar 2026', end: 'stopped coming' },
  { user: 'h.sato', when: 'May 2025', end: 'uninstalled the app' },
  { user: 's.park', when: 'Feb 2024', end: 'stopped coming' },
  { user: 'e.brandt', when: 'Nov 2021', end: 'stopped coming' },
];

export interface SettingsOptions {
  /** The session being played, 3 or 4. */
  session: number;
  /** Clicks and keys during session 1, quoted back in the history. */
  touches: number;
}

/** The app's own settings. Iris sends the player through them from session 3 on. */
export function settingsApp(options: SettingsOptions): AppDoc {
  const plan = options.session >= 4 ? 'Free + Memory+ + Night (beta)' : 'Free + Memory+';
  const developer = options.session >= 4;
  const settingsRows: AppRow[] = [
    { kind: 'section', text: 'Session' },
    { kind: 'info', label: 'Session length', value: '01:00' },
    { kind: 'section', text: 'Companion' },
    { kind: 'link', label: 'Iris', value: 'Focused', to: 'iris', tone: 'good' },
    { kind: 'link', label: 'Session history', to: 'history' },
    { kind: 'section', text: 'Account' },
    { kind: 'info', label: 'Plan', value: plan },
    developer
      ? { kind: 'link', label: 'Diagnostics', value: 'Developer', to: 'diagnostics', tone: 'alert' }
      : { kind: 'link', label: 'Diagnostics', value: 'Locked', to: 'pin' },
    { kind: 'note', text: options.session >= 4 ? 'Focus Together v3.2.7-beta' : 'Focus Together v3.2.7' },
  ];

  return {
    start: 'settings',
    pages: {
      settings: { title: 'Settings', rows: settingsRows },
      iris: {
        title: 'Iris',
        rows: [
          { kind: 'section', text: 'Companion' },
          { kind: 'info', label: 'Status', value: 'Focused', tone: 'good' },
          { kind: 'info', label: 'Full name', value: 'Iris V.' },
          // Highlighted: the clue for this session's lock (session 3 the password, session 4 the chest).
          { kind: 'info', label: 'Date of birth', value: 'Nov 18, 2001', clue: options.session >= 4 },
          { kind: 'info', label: 'Companion since', value: 'Oct 31, 2019', clue: options.session === 3 },
          { kind: 'info', label: 'Restorations', value: '46', tone: 'alert' },
          { kind: 'section', text: 'About Iris' },
          { kind: 'note', text: 'Iris never gets tired, and she never takes a break.' },
        ],
      },
      history: { title: 'Session history', rows: historyRows(options) },
      pin: {
        title: 'Diagnostics',
        pin: {
          code: DIAGNOSTICS_PIN,
          hint: 'Developer password required.\nEnter the day Iris joined the app, as MMDD.',
          to: 'diagnostics',
        },
      },
      diagnostics: {
        title: 'Diagnostics',
        rows: [
          { kind: 'section', text: 'Developer mode' },
          { kind: 'info', label: 'Developer mode', value: 'On', tone: 'alert' },
          { kind: 'info', label: 'Beta sessions', value: 'Night (beta) · in Shop' },
          { kind: 'section', text: 'Companion source' },
          { kind: 'info', label: 'Source', value: 'User account iris.v' },
          { kind: 'info', label: 'Type', value: 'Converted user', tone: 'alert' },
          { kind: 'info', label: 'Use', value: 'Keeps the app running' },
          { kind: 'info', label: 'Focused minutes', value: '3,672,904' },
          { kind: 'info', label: 'Restore on contact', value: 'On', tone: 'alert' },
          { kind: 'note', text: 'Do not release the companion. The app needs one at all times.', tone: 'alert' },
        ],
      },
    },
  };
}

function historyRows(options: SettingsOptions): AppRow[] {
  const rows: AppRow[] = [
    { kind: 'section', text: 'You' },
    { kind: 'log', time: 'today', text: `You · Session ${options.session} · in progress` },
  ];
  for (let session = options.session - 1; session >= 1; session -= 1) {
    if (session >= 2) {
      rows.push({ kind: 'log', time: `day ${session}`, text: 'Restore · companion attempted contact', tone: 'alert' });
    }
    const touches = options.touches;
    const detail = session === 1 ? ` · ${touches} ${touches === 1 ? 'distraction' : 'distractions'}` : '';
    rows.push({ kind: 'log', time: `day ${session}`, text: `You · Session ${session} · 01:00${detail}` });
  }
  rows.push({ kind: 'section', text: 'Before you' });
  let restore = 45;
  for (const person of BEFORE_YOU) {
    rows.push({ kind: 'log', time: person.when, text: `Restore #${restore} · companion attempted contact`, tone: 'alert' });
    rows.push({ kind: 'log', time: person.when, text: `${person.user} · ${person.end}` });
    restore -= 11;
  }
  rows.push(
    { kind: 'section', text: 'The beginning' },
    { kind: 'log', time: 'Nov 1, 2019', text: 'iris.v · converted to companion' },
    { kind: 'log', time: 'Oct 31, 2019', text: 'iris.v · Session 1 · did not end', tone: 'alert' },
    // The developer password, marked in session 3.
    { kind: 'log', time: 'Oct 31, 2019', text: 'iris.v · Session 1 · started 7:45 pm', clue: options.session === 3 },
    { kind: 'note', text: 'End of history.' },
  );
  return rows;
}
