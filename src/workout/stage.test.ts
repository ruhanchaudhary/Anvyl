import { layout } from '../theme/tokens';
import { anvilHeight } from './stage';

const phone = { windowHeight: 860, insets: 72, fontScale: 1, keyboardOpen: false };

describe('anvilHeight', () => {
  it('is large on an ordinary phone and never larger than the most', () => {
    expect(anvilHeight(phone)).toBeGreaterThan(176);
    expect(anvilHeight({ ...phone, windowHeight: 932 })).toBe(layout.anvilMax);
    expect(anvilHeight({ ...phone, windowHeight: 1200 })).toBe(layout.anvilMax);
  });

  it('gives way to the logger on a short phone and with large text', () => {
    const short = anvilHeight({ ...phone, windowHeight: 700 });
    expect(short).toBeLessThan(layout.anvilMax);
    expect(short).toBeGreaterThan(layout.anvilMin);
    expect(anvilHeight({ ...phone, windowHeight: 700, fontScale: 1.5 })).toBeLessThan(
      anvilHeight({ ...phone, windowHeight: 700 }),
    );
  });

  it('keeps room for the rest timer and "Next exercise" on an ordinary phone', () => {
    // 488 for the logger, 52 for the rest timer, and 64 for the button with its gap.
    for (const windowHeight of [860, 932]) {
      expect(windowHeight - 72 - anvilHeight({ ...phone, windowHeight })).toBeGreaterThanOrEqual(
        488 + 52 + 64,
      );
    }
    // On a shorter one that button scrolls, rather than shrinking the anvil to a sliver.
    expect(anvilHeight({ ...phone, windowHeight: 812 })).toBe(176);
  });

  it('keeps the logger and the rest timer in view at 640, and the logger with tall insets', () => {
    const small = { ...phone, windowHeight: 640 };
    expect(anvilHeight({ ...small, insets: 0 }) + 488 + 52).toBeLessThanOrEqual(640);
    expect(anvilHeight({ ...small, insets: 24 }) + 488 + 52).toBeLessThanOrEqual(640 - 20);
    expect(anvilHeight(small) + 488).toBeLessThanOrEqual(640 - 72);
  });

  it('never disappears, and is smallest with the keyboard open', () => {
    expect(anvilHeight({ ...phone, windowHeight: 300 })).toBe(layout.anvilMin);
    expect(anvilHeight({ ...phone, keyboardOpen: true })).toBe(layout.anvilKeyboard);
  });
});
