import { layout } from '../theme/tokens';

/** Height of everything that must be visible under the anvil: heat label to "Log set" button. */
const LOGGER_HEIGHT = 488;
/** The rest timer under that button. Its place is kept when none is running. */
const REST_HEIGHT = 52;
/** The "Next exercise" button and the gap above it. */
const NEXT_HEIGHT = 64;
/** The anvil gives up height for the "Next exercise" button only down to this. Below it, the button may scroll. */
const ANVIL_COMFORT = 176;
/** How much of that is text that grows with the phone's font size setting. */
const LOGGER_TEXT_HEIGHT = 150;

export type StageInput = {
  windowHeight: number;
  /** Safe areas at the top and bottom. */
  insets: number;
  fontScale: number;
  keyboardOpen: boolean;
  /** Text shown above the "Log set" button only some of the time. */
  extra?: number;
};

/**
 * The anvil's height above a workout: as big as it can be while the active set and the rest timer
 * still fit on the screen without scrolling. Room for "Next exercise" is kept even before it shows,
 * so "Log set" never moves under a thumb when it appears.
 */
export function anvilHeight({
  windowHeight,
  insets,
  fontScale,
  keyboardOpen,
  extra = 0,
}: StageInput): number {
  if (keyboardOpen) return layout.anvilKeyboard;
  const logger = LOGGER_HEIGHT + LOGGER_TEXT_HEIGHT * Math.max(fontScale - 1, 0);
  const free = Math.floor(windowHeight - insets - logger - REST_HEIGHT - extra * fontScale);
  const height = Math.max(free - NEXT_HEIGHT, Math.min(free, ANVIL_COMFORT));
  return Math.min(Math.max(height, layout.anvilMin), layout.anvilMax);
}
