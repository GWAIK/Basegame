import { CAMERA_CONFIG } from '../camera/CameraConfig';
import type { Game } from '../core/Game';
import { DIALOGUE_CONFIG } from '../dialogue/DialogueConfig';
import { PAUSE_CONFIG } from '../pause/PauseConfig';
import { TIMER_CONFIG } from '../timer/TimerConfig';
import {
  actions,
  button,
  colorField,
  el,
  fillSelect,
  hint,
  rangeField,
  section,
  snippet,
} from './dockUi';

/** Everything that runs the game by hand: the clock, sound, dialogues, locks, camera, and live tuning. */
export function renderPlay(game: Game): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const level = game.location ? game.content.level(game.location.levelId) : null;

  fragment.append(section('play.timer', 'Timer', (body) => {
    if (!level || level.timer === 'none') {
      body.append(hint('This level has no clock.'));
      return;
    }
    const hold = button('', () => {
      game.holdTimer(!game.isTimerHeld);
      refreshHold();
    });
    const refreshHold = () => {
      hold.textContent = game.isTimerHeld ? 'Resume' : 'Freeze';
      hold.classList.toggle('is-on', game.isTimerHeld);
    };
    refreshHold();
    body.append(actions(
      hold,
      button('−10 s', () => game.trimTimer(10)),
      button('End focus', () => game.trimTimer(Number.MAX_SAFE_INTEGER), 'dock-btn is-danger', 'Drops the clock to 00:00, like the minute running out'),
    ));
    body.append(hint(`Clock: ${level.timer}. Set "timer" in level.json to change it.`));
  }));

  fragment.append(section('play.audio', 'Audio', (body) => {
    body.append(rangeField('Master', game.masterVolume, 0, 1, 0.01, (value) => game.setMasterVolume(value)));
  }));

  if (game.content.knots.length > 0) {
    fragment.append(section('play.dialogues', 'Dialogues', (body) => {
      const select = el('select', 'dock-input dock-grow');
      fillSelect(select, game.content.knots.map((id) => ({ value: id, label: id, group: knotGroup(id) })));
      const play = button('Play', () => game.playDialogue(select.value), 'dock-btn is-primary');
      body.append(el('div', 'dock-inline', select, play));
      body.append(hint('Plays the knot over the current scene. Ink variables change for real.'));
    }));
  }

  if (level && level.locks.length > 0) {
    fragment.append(section('play.locks', 'Locks', (body) => {
      body.append(actions(button('Reset locks', () => game.resetLocks(), 'dock-btn', 'Every lock forgets its wheels and closes again')));
    }));
  }

  fragment.append(section('play.camera', 'Camera', (body) => {
    body.append(actions(
      button('Shake', () => game.shakeCamera()),
      button('Reset', () => game.resetCamera()),
    ));
    body.append(
      rangeField('Offset X', CAMERA_CONFIG.maxOffsetX, 0, 120, 1, (value) => (CAMERA_CONFIG.maxOffsetX = value)),
      rangeField('Offset Y', CAMERA_CONFIG.maxOffsetY, 0, 80, 1, (value) => (CAMERA_CONFIG.maxOffsetY = value)),
      rangeField('Edge', CAMERA_CONFIG.edgeZone, 0.05, 0.5, 0.01, (value) => (CAMERA_CONFIG.edgeZone = value)),
      rangeField('Smoothing', CAMERA_CONFIG.smoothing, 0.01, 0.3, 0.01, (value) => (CAMERA_CONFIG.smoothing = value)),
      rangeField('Headbob X', CAMERA_CONFIG.headbobX, 0, 12, 0.1, (value) => (CAMERA_CONFIG.headbobX = value)),
      rangeField('Headbob Y', CAMERA_CONFIG.headbobY, 0, 12, 0.1, (value) => (CAMERA_CONFIG.headbobY = value)),
      rangeField('Bob period', CAMERA_CONFIG.headbobPeriod, 800, 8000, 50, (value) => (CAMERA_CONFIG.headbobPeriod = value)),
    );
    body.append(tuningSnippet('CAMERA_CONFIG', () => ({ ...CAMERA_CONFIG })));
  }, false));

  fragment.append(el('p', 'dock-divider', 'Look tuning'));
  fragment.append(hint('Sliders change the game live. Copy the values into the matching *Config.ts to keep them.'));

  fragment.append(section('play.dialogueBox', 'Dialogue box', (body) => {
    const values = tuningSnippet('DIALOGUE_CONFIG', () => ({
      nameSize: DIALOGUE_CONFIG.nameSize,
      textSize: DIALOGUE_CONFIG.textSize,
      bottom: DIALOGUE_CONFIG.bottom,
      lineColor: DIALOGUE_CONFIG.lineColor,
      lineThickness: DIALOGUE_CONFIG.lineThickness,
      lineLength: DIALOGUE_CONFIG.lineLength,
      portraitSize: DIALOGUE_CONFIG.portraitSize,
      portraitGap: DIALOGUE_CONFIG.portraitGap,
    }));
    const refresh = () => values.dispatchEvent(new Event('refresh'));
    body.append(
      rangeField('Name', DIALOGUE_CONFIG.nameSize, 12, 96, 1, (value) => { DIALOGUE_CONFIG.nameSize = value; refresh(); }),
      rangeField('Text', DIALOGUE_CONFIG.textSize, 12, 72, 1, (value) => { DIALOGUE_CONFIG.textSize = value; refresh(); }),
      rangeField('Bottom', DIALOGUE_CONFIG.bottom, 0, 800, 1, (value) => { DIALOGUE_CONFIG.bottom = value; refresh(); }),
      colorField('Line', DIALOGUE_CONFIG.lineColor, (value) => { DIALOGUE_CONFIG.lineColor = value; refresh(); }),
      rangeField('Thickness', DIALOGUE_CONFIG.lineThickness, 1, 24, 1, (value) => { DIALOGUE_CONFIG.lineThickness = value; refresh(); }),
      rangeField('Length', DIALOGUE_CONFIG.lineLength, 40, 1600, 1, (value) => { DIALOGUE_CONFIG.lineLength = value; refresh(); }),
      actions(button('Show a sample', () => game.playDialogue(game.content.knots[0] ?? ''), 'dock-btn', 'Plays the first knot so you can see the box')),
      values,
    );
  }, false));

  fragment.append(section('play.timerLook', 'Timer look', (body) => {
    const values = tuningSnippet('TIMER_CONFIG', () => ({
      size: TIMER_CONFIG.size,
      top: TIMER_CONFIG.top,
      right: TIMER_CONFIG.right,
      color: TIMER_CONFIG.color,
    }));
    const refresh = () => values.dispatchEvent(new Event('refresh'));
    body.append(
      rangeField('Size', TIMER_CONFIG.size, 10, 96, 1, (value) => { TIMER_CONFIG.size = value; refresh(); }),
      rangeField('Top', TIMER_CONFIG.top, 0, 800, 1, (value) => { TIMER_CONFIG.top = value; refresh(); }),
      rangeField('Right', TIMER_CONFIG.right, 0, 800, 1, (value) => { TIMER_CONFIG.right = value; refresh(); }),
      colorField('Color', TIMER_CONFIG.color, (value) => { TIMER_CONFIG.color = value; refresh(); }),
      values,
    );
  }, false));

  fragment.append(section('play.pause', 'Pause screen', (body) => {
    const values = tuningSnippet('PAUSE_CONFIG', () => ({ ...PAUSE_CONFIG }));
    const refresh = () => values.dispatchEvent(new Event('refresh'));
    const write = (key: keyof typeof PAUSE_CONFIG) => (value: number) => {
      PAUSE_CONFIG[key] = value;
      refresh();
    };
    body.append(
      hint('Open the pause menu (P or Esc in a level) to see changes.'),
      rangeField('Blur', PAUSE_CONFIG.blur, 0, 32, 0.5, write('blur')),
      rangeField('Width', PAUSE_CONFIG.buttonWidth, 80, 1400, 1, write('buttonWidth')),
      rangeField('Height', PAUSE_CONFIG.buttonHeight, 24, 280, 1, write('buttonHeight')),
      rangeField('X', PAUSE_CONFIG.x, 0, 1920, 1, write('x')),
      rangeField('Resume Y', PAUSE_CONFIG.resumeY, 0, 1080, 1, write('resumeY')),
      rangeField('Settings Y', PAUSE_CONFIG.settingsY, 0, 1080, 1, write('settingsY')),
      rangeField('Menu Y', PAUSE_CONFIG.menuY, 0, 1080, 1, write('menuY')),
      values,
    );
  }, false));

  return fragment;
}

/** The config object as TypeScript, ready to paste. Listens for a "refresh" event. */
function tuningSnippet(name: string, read: () => Record<string, unknown>): HTMLElement {
  const text = () => {
    const lines = Object.entries(read()).map(([key, value]) => `  ${key}: ${JSON.stringify(value).replace(/"/g, "'")},`);
    return `export const ${name} = {\n${lines.join('\n')}\n};`;
  };
  const values = snippet(text, 5);
  values.root.addEventListener('refresh', values.refresh);
  return values.root;
}

/** "ch1_level3_snooped" files under Chapter 1, the rest under Shared. */
function knotGroup(id: string): string {
  const match = /^ch(\d+)_/.exec(id);
  return match ? `Chapter ${match[1]}` : 'Shared';
}
