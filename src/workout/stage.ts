import { layout } from '../theme/tokens';

/** Height of everything that must be visible under the anvil: heat label to "Log set" button. */
const LOGGER_HEIGHT = 456;
/** How much of that is text that grows with the phone's font size setting. */
const LOGGER_TEXT_HEIGHT = 130;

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
 * The anvil's height above a workout: as big as it can be while the active set still fits on the
 * screen without scrolling.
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
  const free = Math.floor(windowHeight - insets - logger - extra * fontScale);
  return Math.min(Math.max(free, layout.anvilMin), layout.anvilMax);
}
