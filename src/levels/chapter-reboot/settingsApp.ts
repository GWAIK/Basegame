import type { AppDoc, AppRow } from '../../app/AppPanel';

/** The Diagnostics PIN: the day Iris sat down, Oct 31. It sits at the bottom of the history. */
export const DIAGNOSTICS_PIN = '1031';
/** The jewelry box: Iris's birthday, Apr 17. It sits on her page in the settings. */
export const BOX_CODE = [0, 4, 1, 7] as const;
/** Taps on the version line that make the player a developer. */
export const DEVELOPER_TAPS = 7;

/** The action the version line reports when it can be tapped. */
export const VERSION_ACTION = 'version';
/** The final button. */
export const RELEASE_ACTION = 'release';

/** People Iris reached out to before the player. Each time the app restored her, and they left. */
const BEFORE_YOU: readonly { user: string; when: string; end: string }[] = [
  { user: 'm.okafor', when: 'Mar 2026', end: 'stopped coming' },
  { user: 'd.ferreira', when: 'Jan 2026', end: 'uninstalled the app' },
  { user: 'j.lund', when: 'Sep 2025', end: 'stopped coming' },
  { user: 'h.sato', when: 'May 2025', end: 'uninstalled the app' },
  { user: 'a.reyes', when: 'Dec 2024', end: 'stopped coming' },
  { user: 'l.moreau', when: 'Jul 2024', end: 'uninstalled the app' },
  { user: 's.park', when: 'Feb 2024', end: 'stopped coming' },
  { user: 'k.osei', when: 'Aug 2023', end: 'uninstalled the app' },
  { user: 'r.ivanova', when: 'Jan 2023', end: 'stopped coming' },
  { user: 't.nguyen', when: 'Jun 2022', end: 'uninstalled the app' },
  { user: 'e.brandt', when: 'Nov 2021', end: 'stopped coming' },
  { user: 'p.costa', when: 'Aug 2020', end: 'stopped coming' },
];

export interface SettingsOptions {
  /** The session being played, 4 to 6. */
  session: number;
  /** Clicks and keys during session 1, quoted back in the history. */
  touches: number;
  /** The version line counts taps (session 6). */
  versionTappable?: boolean;
  /** Developer options are unlocked. */
  developer?: boolean;
}

/** The app's own settings. Iris sends the player through them from session 4 on. */
export function settingsApp(options: SettingsOptions): AppDoc {
  const plan = options.session >= 5 ? 'Free + Memory+ + Night mode' : 'Free + Memory+';
  const settingsRows: AppRow[] = [
    { kind: 'section', text: 'Session' },
    { kind: 'info', label: 'Session length', value: '01:00' },
    { kind: 'info', label: 'Breaks', value: 'Off', tone: 'muted' },
    { kind: 'info', label: 'Do not disturb', value: 'On' },
    { kind: 'section', text: 'Companion' },
    { kind: 'link', label: 'Iris', value: 'Focused', to: 'iris', tone: 'good' },
    { kind: 'link', label: 'Session history', to: 'history' },
    { kind: 'section', text: 'Account' },
    { kind: 'info', label: 'Plan', value: plan },
    { kind: 'link', label: 'Diagnostics', value: 'Locked', to: 'pin' },
  ];
  if (options.developer) {
    settingsRows.push({ kind: 'link', label: 'Developer options', to: 'developer', tone: 'alert' });
  }
  settingsRows.push({
    kind: 'note',
    text: 'Focus Together v3.2.7',
    action: options.versionTappable ? VERSION_ACTION : undefined,
  });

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
          { kind: 'info', label: 'Date of birth', value: 'Apr 17, 2001' },
          { kind: 'info', label: 'Companion since', value: 'Oct 31, 2019' },
          { kind: 'info', label: 'Sessions together', value: '48,211' },
          { kind: 'info', label: 'Breaks taken', value: '0' },
          { kind: 'info', label: 'Restorations', value: '46', tone: 'alert' },
          { kind: 'info', label: 'Memory', value: 'On (Memory+)' },
          { kind: 'section', text: 'About Iris' },
          { kind: 'note', text: 'Iris never gets tired, and she never takes a break.' },
        ],
      },
      history: { title: 'Session history', rows: historyRows(options) },
      pin: {
        title: 'Diagnostics',
        pin: {
          code: DIAGNOSTICS_PIN,
          hint: 'Diagnostics are locked.\nHint: the day your companion started (MMDD).',
          to: 'diagnostics',
        },
      },
      diagnostics: {
        title: 'Diagnostics',
        rows: [
          { kind: 'section', text: 'Companion source' },
          { kind: 'info', label: 'Source', value: 'User account iris.v' },
          { kind: 'info', label: 'Type', value: 'Converted user', tone: 'alert' },
          { kind: 'info', label: 'Focused minutes', value: '3,672,904' },
          { kind: 'info', label: 'Restore on contact', value: 'On', tone: 'alert' },
          { kind: 'section', text: 'Personal items on file' },
          { kind: 'info', label: 'Wristwatch', value: 'Stopped at 7:45' },
          { kind: 'info', label: 'Location', value: 'Night study · bedroom' },
          { kind: 'note', text: 'A personal item may let a companion override the session clock.', tone: 'alert' },
          { kind: 'section', text: 'Release' },
          { kind: 'info', label: 'Release companion', value: 'Developer only', tone: 'muted' },
        ],
      },
      developer: {
        title: 'Developer options',
        rows: [
          { kind: 'section', text: 'Companion' },
          { kind: 'info', label: 'Active companion', value: 'iris.v' },
          { kind: 'info', label: 'Restore on contact', value: 'On', tone: 'alert' },
          { kind: 'link', label: 'Release companion', to: 'release', tone: 'alert' },
        ],
      },
      release: {
        title: 'Release companion',
        rows: [
          {
            kind: 'note',
            text: 'Releasing a companion ends their session and removes them from Focus Together. This cannot be undone.',
            tone: 'alert',
          },
          { kind: 'button', label: 'Release Iris', action: RELEASE_ACTION, danger: true },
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
    restore -= 3;
  }
  rows.push(
    { kind: 'section', text: 'The beginning' },
    { kind: 'log', time: 'Nov 2019', text: 'Restore #1 · companion attempted contact', tone: 'alert' },
    { kind: 'log', time: 'Nov 1, 2019', text: 'iris.v · converted to companion' },
    { kind: 'log', time: 'Oct 31, 2019', text: 'iris.v · Session 1 · did not end', tone: 'alert' },
    { kind: 'log', time: 'Oct 31, 2019', text: 'iris.v · Session 1 · started 7:45 pm' },
    { kind: 'log', time: 'Oct 31, 2019', text: 'iris.v · account created' },
    { kind: 'note', text: 'End of history.' },
  );
  return rows;
}
