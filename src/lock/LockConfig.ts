import type { LockSounds } from './types';

/**
 * Sounds a lock plays when its level.json entry leaves them out.
 * Swap a file here to change every lock at once. A lock can still set its own.
 */
export const LOCK_DEFAULT_SOUNDS: LockSounds = {
  change: { file: '/shared/audio/lock-tick.wav', volume: 0.7 },
  solve: { file: '/shared/audio/lock-unlock.wav', volume: 0.9 },
  open: { file: '/shared/audio/click.wav', volume: 0.6 },
  close: { file: '/shared/audio/click.wav', volume: 0.5 },
};

/** Live values for the padlock. Sizes are fractions of the padlock width unless noted. */
export const LOCK_CONFIG = {
  /** Milliseconds the open padlock stays up before it closes by itself. */
  solveHoldMs: 1300,
  /** Milliseconds the shackle takes to spring open. */
  springMs: 260,
  /** Milliseconds a wheel takes to roll to its next value. */
  pulseMs: 140,
  /** Widest the padlock body gets, in screen pixels. */
  maxWidth: 460,
  /** Height of the body against its width. */
  aspect: 0.62,
  /** Most wheels a lock can have. More would not fit the padlock. */
  maxWheels: 6,
};
