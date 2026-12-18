import type { PopupMessage } from './Popup';

/**
 * The "?" on the menu. Written like the help section of a real timer app
 * (Pomofocus, TickTick, Forest): plain steps with real numbers, no pitch.
 */
export const POMODORO_HELP: PopupMessage = {
  eyebrow: 'Help',
  title: 'What is Pomodoro?',
  text: 'A simple way to study or work: focus on one task until the timer rings, then take a short break.',
  points: [
    'Pick one thing to work on.',
    'Tap Start Focus. The timer starts.',
    'Work until it hits 00:00. Leave the screen alone.',
  ],
  footer: 'Pomodoro is Italian for tomato, after the kitchen timer it was named for.',
  confirm: 'OK',
};
